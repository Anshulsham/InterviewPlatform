const { createClient } = require('redis');

const redisClient = createClient({
    username: 'default',
    password: process.env.REDIS_PASS,
    socket: {
        host: process.env.REDIS_HOST,
        port: process.env.REDIS_PORT
    }
});

redisClient.on('error', (err) => console.log('❌ Redis Client Error', err));

(async () => {
    if (!redisClient.isOpen) {
        await redisClient.connect();
        console.log('✅ Redis Connected to Cloud');
    }
})();

module.exports = redisClient;