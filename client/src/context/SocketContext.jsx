import React, { createContext, useCallback, useState, useRef, useEffect } from 'react';
import { io } from 'socket.io-client';
import { useNavigate } from 'react-router-dom';
import { API_ORIGIN } from '../utils/axiosClient';

const SocketContext = createContext();

const socket = io(API_ORIGIN, {
    autoConnect: false,
    withCredentials: true
});

const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' }
    ]
};

const SocketProvider = ({ children }) => {
    const navigate = useNavigate();

    // --- STATE ---
    const [localStream, setLocalStream] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);
    const [isRoomFull, setIsRoomFull] = useState(false);
    const [isHost, setIsHost] = useState(false);

    // Security / Waiting Room State
    const [incomingRequest, setIncomingRequest] = useState(null);
    const [isWaiting, setIsWaiting] = useState(false);

    // Notepad State
    const [remoteText, setRemoteText] = useState('');
    const [remoteNoteMode, setRemoteNoteMode] = useState(null);

    // Screen Share State
    const [isScreenSharing, setIsScreenSharing] = useState(false);

    // --- REFS ---
    const localStreamRef = useRef(null);
    const peerConnection = useRef(null);
    const roomIdRef = useRef('');

    // --- HELPERS ---
    const createPeerConnection = useCallback(() => {
        const pc = new RTCPeerConnection(ICE_SERVERS);

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => {
                pc.addTrack(track, localStreamRef.current);
            });
        }

        pc.ontrack = (event) => {
            console.log("Received Remote Stream");
            setRemoteStream(event.streams[0]);
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('candidate', { room: roomIdRef.current, payload: event.candidate });
            }
        };
        peerConnection.current = pc;
        return pc;
    }, []);

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            setLocalStream(stream);
            localStreamRef.current = stream;
            return stream;
        } catch (err) {
            console.error("Error accessing camera:", err);
        }
    };

    const joinRoom = (room, dbUserId = null) => {
        roomIdRef.current = room;
        const storedId = localStorage.getItem('stream_user_id');

        const emitJoin = () => socket.emit('join-room', {
            roomId: room,
            userId: storedId,
            dbUserId: dbUserId
        });

        if (socket.connected) {
            emitJoin();
            return;
        }

        socket.once('connect', emitJoin);
        socket.connect();
    };

    const toggleMic = () => {
        if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach(t => t.enabled = !t.enabled);
            return localStreamRef.current.getAudioTracks()[0].enabled;
        }
        return false;
    };

    const toggleVideo = () => {
        if (localStreamRef.current) {
            localStreamRef.current.getVideoTracks().forEach(t => t.enabled = !t.enabled);
            return localStreamRef.current.getVideoTracks()[0].enabled;
        }
        return false;
    };

    const switchVideoSource = (stream) => {
        setLocalStream(stream);
        localStreamRef.current = stream;
        if (peerConnection.current) {
            const videoTrack = stream.getVideoTracks()[0];
            const sender = peerConnection.current.getSenders().find((s) => s.track.kind === "video");
            if (sender) sender.replaceTrack(videoTrack);
        }
    };

    const shareScreen = async () => {
        try {
            const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
            setIsScreenSharing(true);
            switchVideoSource(screenStream);
            const screenTrack = screenStream.getVideoTracks()[0];
            screenTrack.onended = async () => {
                setIsScreenSharing(false);
                const cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                switchVideoSource(cameraStream);
            };
            return true;
        } catch (error) {
            console.error("Failed to share screen:", error);
            return false;
        }
    };

    const acceptEntry = () => {
        if (incomingRequest) {
            socket.emit('accept-entry', { guestId: incomingRequest.guestId, roomId: roomIdRef.current });
            setIncomingRequest(null);
        }
    };

    const rejectEntry = () => {
        if (incomingRequest) {
            socket.emit('reject-entry', { guestId: incomingRequest.guestId, roomId: roomIdRef.current });
            setIncomingRequest(null);
        }
    };

    const sendText = (text) => {
        socket.emit('text-change', { roomId: roomIdRef.current, text });
    };

    const toggleRemoteNoteMode = (isOpen) => {
        socket.emit('toggle-note-mode', { roomId: roomIdRef.current, isOpen });
    };

    const endMeeting = () => {
        socket.emit('end-room', { roomId: roomIdRef.current });
    };

    // WebRTC Flow
    const createOffer = useCallback(async () => {
        console.log("Creating Offer...");
        const pc = createPeerConnection();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('offer', { room: roomIdRef.current, payload: pc.localDescription });
    }, [createPeerConnection]);

    const handleReceiveOffer = useCallback(async (offer) => {
        console.log("Received Offer, Creating Answer...");
        const pc = createPeerConnection();
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { room: roomIdRef.current, payload: pc.localDescription });
    }, [createPeerConnection]);

    const handleReceiveAnswer = useCallback(async (answer) => {
        if (peerConnection.current) await peerConnection.current.setRemoteDescription(answer);
    }, []);

    const handleReceiveCandidate = useCallback(async (candidate) => {
        if (peerConnection.current) {
            try { await peerConnection.current.addIceCandidate(candidate); } catch (e) { console.error(e); }
        }
    }, []);

    // --- 1. INITIALIZE IDENTITY ---
    useEffect(() => {
        let storedId = localStorage.getItem('stream_user_id');
        if (!storedId) {
            storedId = Math.random().toString(36).substring(2, 15);
            localStorage.setItem('stream_user_id', storedId);
        }

        socket.on('room-joined', () => {
            console.log("Server confirmed: I am the HOST");
            setIsHost(true);
            setIsWaiting(false);
        });

        socket.on('room-full', (msg) => {
            setIsRoomFull(true);
            alert(msg);
            navigate('/');
        });

        socket.on('user-connected', (connectedUserId) => {
            console.log("User connected (Video Start Signal):", connectedUserId);
            createOffer();
        });

        socket.on('offer', (data) => handleReceiveOffer(data));
        socket.on('answer', (data) => handleReceiveAnswer(data));
        socket.on('candidate', (data) => handleReceiveCandidate(data));

        socket.on('user-disconnected', () => {
            setRemoteStream(null);
            if (peerConnection.current) peerConnection.current.close();
        });

        socket.on('waiting-for-host', () => {
            console.log("Server said: Wait for Host");
            setIsWaiting(true);
        });

        socket.on('entry-accepted', () => {
            console.log("Server said: You are IN");
            setIsWaiting(false);

            setTimeout(() => {
                const myId = localStorage.getItem('stream_user_id');
                console.log("Emitting guest-ready...");
                socket.emit('guest-ready', { roomId: roomIdRef.current, userId: myId });
            }, 500);
        });

        socket.on('entry-rejected', () => {
            setIsWaiting(false);
            alert("The host denied your request.");
            navigate('/');
        });

        socket.on('entry-requested', ({ guestId, socketId, guestName, guestEmail, guestPicture }) => {
            setIncomingRequest({ guestId, socketId, guestName, guestEmail, guestPicture });
        });

        socket.on('room-access-denied', (payload) => {
            setIsWaiting(false);
            alert(payload?.message || "You are not authorized to join this room.");
            navigate('/');
        });

        socket.on('text-update', (newText) => setRemoteText(newText));
        socket.on('note-mode-update', (isOpen) => setRemoteNoteMode(isOpen));

        socket.on('room-ended', () => {
            alert("The meeting has been ended by the host.");
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach(track => track.stop());
            }
            navigate('/');
            window.location.reload();
        });

        return () => {
            socket.removeAllListeners();
        };
    }, [createOffer, handleReceiveAnswer, handleReceiveCandidate, handleReceiveOffer, navigate]);

    return (
        <SocketContext.Provider value={{
            localStream, remoteStream, joinRoom, startCamera, isRoomFull,
            toggleMic, toggleVideo, shareScreen,
            incomingRequest, isWaiting, acceptEntry, rejectEntry,
            sendText, remoteText,
            toggleRemoteNoteMode, remoteNoteMode,
            isScreenSharing,
            isHost, endMeeting
        }}>
            {children}
        </SocketContext.Provider>
    );
};

export { SocketContext, SocketProvider };
