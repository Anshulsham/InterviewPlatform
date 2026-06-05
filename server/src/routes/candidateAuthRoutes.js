const express = require("express");
const rateLimit = require("express-rate-limit");
const {
    getCandidateRoomSession,
    handleGoogleCallback,
    logoutCandidate,
    startGoogleOAuth
} = require("../controllers/candidateAuthController");

const router = express.Router();

const googleOAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many Google authentication attempts. Please try again later." }
});

router.get("/google/start", googleOAuthLimiter, startGoogleOAuth);
router.get("/google/callback", handleGoogleCallback);
router.get("/session/:roomId", getCandidateRoomSession);
router.post("/logout", logoutCandidate);

module.exports = router;
