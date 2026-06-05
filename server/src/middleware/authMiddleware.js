const jwt = require("jsonwebtoken");
const User = require("../models/user");
const redisClient = require("../config/redis");

const authMiddleware = async (req, res, next) => {
    try {
        // 1. Check for Token in Cookies
        const { token } = req.cookies;
        
        if (!token) {
            // Throwing error here is fine, but sending 401 directly is faster
            return res.status(401).json({ message: "Authentication required" });
        }

        // 2. Verify JWT Signature
        const payload = jwt.verify(token, process.env.JWT_KEY);
        const { _id } = payload;

        if (!_id) {
            return res.status(401).json({ message: "Invalid Token Payload" });
        }

        // 3. Redis Security Check (The "Kill Switch")
        // Check if this specific token has been logged out/blocked
        const isBlocked = await redisClient.exists(`token:${token}`);
        
        if (isBlocked) {
            return res.status(401).json({ message: "Session expired (Logged out)" });
        }

        // 4. Find User in DB
        // OPTIMIZATION: We exclude the password field using .select('-password')
        const user = await User.findById(_id).select('-password');

        if (!user) {
            return res.status(401).json({ message: "User not found" });
        }

        // 5. Attach User to Request
        // Now next controllers (like getCurrentUser) can access req.user._id
        req.user = user;

        next();

    } catch (error) {
        // Handle Token Expiry specifically
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        
        console.error("Auth Middleware Error:", error.message);
        return res.status(401).json({ message: "Invalid Token" });
    }
};

module.exports = authMiddleware;