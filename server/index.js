require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./src/config/db');
require('./src/config/redis'); // Ensures Redis connects

// Import Models & Utils
const Meeting = require('./src/models/meeting');
const socketRepository = require('./src/utils/socketRepository'); // <--- YOUR REDIS TOOL
const { resolveRoomAccessFromSocket } = require('./src/utils/roomAccess');

// Import Routes
const authRoutes = require('./src/routes/authRoutes');
const candidateAuthRoutes = require('./src/routes/candidateAuthRoutes');
const meetingRoutes = require('./src/routes/meetingRoutes');
const candidateRoutes = require('./src/routes/candidate');
const billingRoutes = require('./src/routes/billingRoutes');

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    process.env.CLIENT_URL
].filter(Boolean);

// --- MIDDLEWARE ---
app.use(cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"]
}));

// Mount ONLY the webhook BEFORE express.json() so it gets raw body for Stripe signature verification
// The webhook route itself applies express.raw() internally in billingRoutes.js
app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), require('./src/controllers/billingController').handleWebhook);

app.use(express.json());
app.use(cookieParser());

// --- DATABASE ---
connectDB();

// --- ROUTES ---
app.use('/api/auth', authRoutes);
app.use('/api/candidate-auth', candidateAuthRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/billing', billingRoutes);

// --- SOCKET.IO CONFIG ---
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true
    }
});

// --- SOCKET LOGIC (REDIS BACKED) ---
io.on('connection', (socket) => {
    console.log('Socket Connected:', socket.id);

    // --- 1. JOIN ROOM ---
    socket.on('join-room', async ({ roomId }) => {
        try {
            console.log(`Join Request: Room ${roomId}, Socket ${socket.id}`);

            const access = await resolveRoomAccessFromSocket(socket, roomId);

            if (!access.meeting || !access.allowed) {
                socket.emit('room-access-denied', {
                    message: 'Google authentication is required to join this interview.'
                });
                return;
            }

            await socketRepository.mapSocketToRoom(socket.id, roomId);

            if (access.role === 'host') {
                await socketRepository.setHost(roomId, socket.id);
                socket.join(roomId);
                socket.emit('room-joined');
                console.log(`Host joined (or reconnected) to room: ${roomId}`);

                const queue = await socketRepository.getQueue(roomId);
                if (queue.length > 0) {
                    queue.forEach(guest => {
                        socket.emit('entry-requested', {
                            guestId: guest.userId,
                            socketId: guest.socketId,
                            guestName: guest.guestName,
                            guestEmail: guest.guestEmail,
                            guestPicture: guest.guestPicture
                        });
                    });
                }
                return;
            }

            const candidate = access.candidate;
            const verifiedGuestId = `candidate:${candidate.googleSub || candidate.email}`;
            const guestData = {
                userId: verifiedGuestId,
                socketId: socket.id,
                guestName: candidate.name || 'Candidate',
                guestEmail: candidate.email,
                guestPicture: candidate.picture || ''
            };
            const hostSocketId = await socketRepository.getHost(roomId);

            await socketRepository.removeFromQueue(roomId, socket.id);
            await socketRepository.addToQueue(roomId, guestData);

            if (hostSocketId) {
                io.to(hostSocketId).emit('entry-requested', {
                    guestId: guestData.userId,
                    socketId: guestData.socketId,
                    guestName: guestData.guestName,
                    guestEmail: guestData.guestEmail,
                    guestPicture: guestData.guestPicture
                });
            }

            socket.emit('waiting-for-host');
        } catch (error) {
            console.error('Join Room Error:', error);
            socket.emit('room-access-denied', {
                message: 'Could not verify room access.'
            });
        }
    });

    // --- 2. SECURITY ACTIONS ---
    socket.on('accept-entry', async ({ guestId, roomId }) => {
        const hostSocketId = await socketRepository.getHost(roomId);
        if (hostSocketId !== socket.id) return;

        const queue = await socketRepository.getQueue(roomId);
        const guest = queue.find(g => g.userId === guestId);

        if (guest) {
            console.log(`Host accepted guest: ${guestId}`);
            await socketRepository.removeFromQueue(roomId, guest.socketId);

            const guestSocket = io.sockets.sockets.get(guest.socketId);
            if (guestSocket) {
                guestSocket.join(roomId);
                guestSocket.emit('entry-accepted');
                socket.emit('user-connected', guestId);
            }
        }
    });

    socket.on('reject-entry', async ({ guestId, roomId }) => {
        const hostSocketId = await socketRepository.getHost(roomId);
        if (hostSocketId !== socket.id) return;

        const queue = await socketRepository.getQueue(roomId);
        const guest = queue.find(g => g.userId === guestId);
        
        if (guest) {
            await socketRepository.removeFromQueue(roomId, guest.socketId);
            const guestSocket = io.sockets.sockets.get(guest.socketId);
            if (guestSocket) {
                guestSocket.emit('entry-rejected');
            }
        }
    });

    // --- 3. HANDSHAKE (Guest Ready) ---
    socket.on('guest-ready', async ({ roomId, userId }) => {
        const mappedRoomId = await socketRepository.getRoomBySocketId(socket.id);
        if (mappedRoomId !== roomId) return;

        socket.to(roomId).emit('user-connected', userId);
    });

    // --- 4. WEBRTC SIGNALING ---
    socket.on('offer', async (data) => {
        const mappedRoomId = await socketRepository.getRoomBySocketId(socket.id);
        if (mappedRoomId !== data.room) return;

        socket.to(data.room).emit('offer', data.payload);
    });

    socket.on('answer', async (data) => {
        const mappedRoomId = await socketRepository.getRoomBySocketId(socket.id);
        if (mappedRoomId !== data.room) return;

        socket.to(data.room).emit('answer', data.payload);
    });

    socket.on('candidate', async (data) => {
        const mappedRoomId = await socketRepository.getRoomBySocketId(socket.id);
        if (mappedRoomId !== data.room) return;

        socket.to(data.room).emit('candidate', data.payload);
    });

    // --- 5. COLLABORATION ---
    socket.on('text-change', async (data) => {
        const mappedRoomId = await socketRepository.getRoomBySocketId(socket.id);
        if (mappedRoomId !== data.roomId) return;

        socket.to(data.roomId).emit('text-update', data.text);
    });

    socket.on('toggle-note-mode', async (data) => {
        const mappedRoomId = await socketRepository.getRoomBySocketId(socket.id);
        if (mappedRoomId !== data.roomId) return;

        socket.to(data.roomId).emit('note-mode-update', data.isOpen);
    });

    // --- 6. END MEETING ---
    socket.on('end-room', async ({ roomId }) => {
        const hostSocketId = await socketRepository.getHost(roomId);
        if (hostSocketId !== socket.id) return;

        // [MANUAL END] Only destroy the room if the host explicitly clicks "End"
        io.to(roomId).emit('room-ended');
        await socketRepository.removeHost(roomId);
        io.in(roomId).disconnectSockets();
    });

    // --- 7. DISCONNECT HANDLING (UPDATED) ---
    socket.on('disconnect', async () => {
        const socketId = socket.id;
        
        // Reverse Lookup
        const roomId = await socketRepository.getRoomBySocketId(socketId);
        
        if (roomId) {
            const hostId = await socketRepository.getHost(roomId);
            
            if (hostId === socketId) {
                // [CRITICAL FIX]
                // Host disconnected, but we DO NOT destroy the room.
                // We leave the Redis key active so they can reconnect.
                console.log(`Host disconnected from Room ${roomId} (Session preserved for reconnect)`);
                
            } else {
                // Guest left - remove from queue/room
                await socketRepository.removeFromQueue(roomId, socketId);
                socket.to(roomId).emit('user-disconnected', socketId);
            }
            
            // Clean up the socket mapping
            await socketRepository.removeSocketMapping(socketId);
        }
        console.log('Socket Disconnected:', socketId);
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
});
