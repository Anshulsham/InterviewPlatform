const jwt = require('jsonwebtoken');

const optionalAuth = (req, res, next) => {
    try {
        // 1. Try to find the token (Cookies or Header)
        const token = req.cookies.token || req.headers.authorization?.split(' ')[1];

        // 2. If no token, they are a Guest. Continue.
        if (!token) {
            return next();
        }

        // 3. If token exists, verify it
        const decoded = jwt.verify(token, process.env.JWT_KEY);
        req.user = decoded; // Attach user info (userId) to request
        next();

    } catch (error) {
        // If token is invalid (expired), treat them as a Guest.
        // Do NOT block the request.
        req.user = null;
        next();
    }
};

module.exports = optionalAuth;
