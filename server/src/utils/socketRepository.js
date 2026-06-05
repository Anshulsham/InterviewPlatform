const redisClient = require('../config/redis');

const KEY_PREFIX = 'meeting';

const socketRepository = {
    // --- 1. MAPPING (For Disconnect Cleanup) ---
    mapSocketToRoom: async (socketId, roomId) => {
        // Saves "Socket X is in Room Y"
        await redisClient.set(`socket:${socketId}:room`, roomId, { EX: 86400 });
    },

    getRoomBySocketId: async (socketId) => {
        return await redisClient.get(`socket:${socketId}:room`);
    },

    removeSocketMapping: async (socketId) => {
        await redisClient.del(`socket:${socketId}:room`);
    },

    // --- 2. HOST MANAGEMENT ---
    setHost: async (roomId, socketId) => {
        await redisClient.set(`${KEY_PREFIX}:${roomId}:host`, socketId, { EX: 7200 });
    },

    getHost: async (roomId) => {
        return await redisClient.get(`${KEY_PREFIX}:${roomId}:host`);
    },

    removeHost: async (roomId) => {
        await redisClient.del(`${KEY_PREFIX}:${roomId}:host`);
    },

    // --- 3. QUEUE MANAGEMENT ---
    addToQueue: async (roomId, guestData) => {
        // guestData = { userId, socketId, ... }
        await redisClient.rPush(`${KEY_PREFIX}:${roomId}:queue`, JSON.stringify(guestData));
        await redisClient.expire(`${KEY_PREFIX}:${roomId}:queue`, 7200);
    },

    getQueue: async (roomId) => {
        const list = await redisClient.lRange(`${KEY_PREFIX}:${roomId}:queue`, 0, -1);
        return list.map((item) => JSON.parse(item));
    },

    // [CRITICAL FIX] We now remove by socketId to ensure disconnects work perfectly
    removeFromQueue: async (roomId, socketId) => {
        const key = `${KEY_PREFIX}:${roomId}:queue`;
        const list = await redisClient.lRange(key, 0, -1);
        
        // Find the item that has this specific Socket ID
        const itemToRemove = list.find(itemStr => {
            const item = JSON.parse(itemStr);
            return item.socketId === socketId;
        });

        if (itemToRemove) {
            // Remove exactly that item string
            await redisClient.lRem(key, 1, itemToRemove); 
            console.log(`Redis: Removed socket ${socketId} from queue ${roomId}`);
        }
    }
};

module.exports = socketRepository;