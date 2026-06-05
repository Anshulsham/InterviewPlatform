const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const {
    register,
    verifySignupOtp,
    resendSignupOtp,
    login,
    logout,
    getCurrentUser
} = require('../controllers/authController');

const createAuthLimiter = (limit, message) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message }
});

const registerLimiter = createAuthLimiter(20, "Too many signup attempts. Please try again later.");
const otpVerifyLimiter = createAuthLimiter(30, "Too many verification attempts. Please try again later.");
const otpResendLimiter = createAuthLimiter(10, "Too many verification emails requested. Please try again later.");

// --- ROBUST IMPORT ---
// We import the entire file first to inspect it
const middlewareImport = require('../middleware/authMiddleware');

// Check if it's a named export OR a default export
const authMiddleware = middlewareImport.authMiddleware || middlewareImport;

// DEBUG: If it's still not a function, we crash efficiently with a clear message
if (typeof authMiddleware !== 'function') {
    console.error("❌ CRITICAL ERROR: 'authMiddleware' is not a function.");
    console.error("It was imported as:", typeof middlewareImport);
    console.error("Value:", middlewareImport);
    process.exit(1);
}

// Map the controller functions to routes
router.post('/register', registerLimiter, register);
router.post('/verify-signup-otp', otpVerifyLimiter, verifySignupOtp);
router.post('/resend-signup-otp', otpResendLimiter, resendSignupOtp);
router.post('/login', login);
router.post('/logout', logout);

// Now this is guaranteed to be a function
router.get('/check', authMiddleware, getCurrentUser);

module.exports = router;
