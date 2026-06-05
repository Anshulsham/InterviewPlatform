const User = require("../models/user");
const redisClient = require("../config/redis");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendSignupOtpEmail } = require("../utils/emailService");
const {
    SIGNUP_OTP_TTL_SECONDS,
    SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
    SIGNUP_OTP_MAX_ATTEMPTS,
    SIGNUP_OTP_MAX_RESENDS,
    normalizeEmail,
    maskEmail,
    generateOtp,
    hashOtp,
    isOtpMatch,
    validateSignupInput,
    readPendingSignup,
    clearPendingSignup,
    setPendingSignup,
    buildUserResponse,
    generateToken,
    setAuthCookie,
    pendingSignupKey,
    pendingSignupEmailKey
} = require("../services/authService");

const register = async (req, res) => {
    try {
        const validation = validateSignupInput(req.body);
        if (validation.error) {
            return res.status(400).json({ message: validation.error });
        }

        const { firstName, lastName, emailId, password } = validation.data;

        const existingUser = await User.findOne({ emailId });
        if (existingUser) {
            return res.status(409).json({ message: "Email already registered." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const otp = generateOtp();
        const verificationId = crypto.randomBytes(32).toString("hex");
        const existingVerificationId = await redisClient.get(pendingSignupEmailKey(emailId));

        if (existingVerificationId) {
            await redisClient.del(pendingSignupKey(existingVerificationId));
        }

        const pendingSignup = {
            firstName,
            ...(lastName ? { lastName } : {}),
            emailId,
            password: hashedPassword,
            otpHash: hashOtp(emailId, otp),
            attempts: 0,
            resendCount: 0,
            lastSentAt: Date.now(),
            createdAt: Date.now()
        };

        await setPendingSignup(verificationId, pendingSignup);

        const emailSent = await sendSignupOtpEmail(
            emailId,
            otp,
            firstName,
            Math.ceil(SIGNUP_OTP_TTL_SECONDS / 60)
        );

        if (!emailSent) {
            await clearPendingSignup(verificationId, emailId);
            return res.status(502).json({ message: "Could not send verification email. Please try again." });
        }

        res.status(202).json({
            success: true,
            verificationRequired: true,
            verificationId,
            emailId,
            maskedEmail: maskEmail(emailId),
            expiresIn: SIGNUP_OTP_TTL_SECONDS,
            resendAvailableIn: SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
            message: "Verification code sent to your email."
        });

    } catch (error) {
        console.error("Register Error:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

const verifySignupOtp = async (req, res) => {
    try {
        const verificationId = String(req.body.verificationId || "").trim();
        const otp = String(req.body.otp || "").trim();

        if (!verificationId || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({ message: "Please enter the 6-digit verification code." });
        }

        const pendingSignup = await readPendingSignup(verificationId);
        if (!pendingSignup) {
            return res.status(400).json({ message: "Verification code expired. Please sign up again." });
        }

        const activeVerificationId = await redisClient.get(pendingSignupEmailKey(pendingSignup.emailId));
        if (activeVerificationId !== verificationId) {
            await clearPendingSignup(verificationId);
            return res.status(400).json({ message: "This verification code is no longer active." });
        }

        const existingUser = await User.findOne({ emailId: pendingSignup.emailId });
        if (existingUser) {
            await clearPendingSignup(verificationId, pendingSignup.emailId);
            return res.status(409).json({ message: "Email already registered. Please log in." });
        }

        if (!isOtpMatch(pendingSignup.emailId, otp, pendingSignup.otpHash)) {
            const attempts = Number(pendingSignup.attempts || 0) + 1;

            if (attempts >= SIGNUP_OTP_MAX_ATTEMPTS) {
                await clearPendingSignup(verificationId, pendingSignup.emailId);
                return res.status(429).json({ message: "Too many incorrect codes. Please sign up again." });
            }

            const ttl = await redisClient.ttl(pendingSignupKey(verificationId));
            if (ttl > 0) {
                await setPendingSignup(verificationId, { ...pendingSignup, attempts }, ttl);
            }

            return res.status(400).json({
                message: "Invalid verification code.",
                attemptsRemaining: SIGNUP_OTP_MAX_ATTEMPTS - attempts
            });
        }

        let newUser;
        try {
            newUser = await User.create({
                firstName: pendingSignup.firstName,
                ...(pendingSignup.lastName ? { lastName: pendingSignup.lastName } : {}),
                emailId: pendingSignup.emailId,
                password: pendingSignup.password,
                emailVerified: true,
                emailVerifiedAt: new Date()
            });
        } catch (error) {
            if (error.code === 11000) {
                await clearPendingSignup(verificationId, pendingSignup.emailId);
                return res.status(409).json({ message: "Email already registered. Please log in." });
            }

            throw error;
        }

        await clearPendingSignup(verificationId, pendingSignup.emailId);

        const token = generateToken(newUser._id, newUser.emailId);
        setAuthCookie(res, token);

        res.status(201).json({
            success: true,
            user: buildUserResponse(newUser),
            message: "Account verified and created successfully."
        });

    } catch (error) {
        console.error("Verify Signup OTP Error:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

const resendSignupOtp = async (req, res) => {
    try {
        const verificationId = String(req.body.verificationId || "").trim();

        if (!verificationId) {
            return res.status(400).json({ message: "Verification session is required." });
        }

        const pendingSignup = await readPendingSignup(verificationId);
        if (!pendingSignup) {
            return res.status(400).json({ message: "Verification session expired. Please sign up again." });
        }

        const activeVerificationId = await redisClient.get(pendingSignupEmailKey(pendingSignup.emailId));
        if (activeVerificationId !== verificationId) {
            await clearPendingSignup(verificationId);
            return res.status(400).json({ message: "This verification session is no longer active." });
        }

        const existingUser = await User.findOne({ emailId: pendingSignup.emailId });
        if (existingUser) {
            await clearPendingSignup(verificationId, pendingSignup.emailId);
            return res.status(409).json({ message: "Email already registered. Please log in." });
        }

        const now = Date.now();
        const secondsUntilResend = Math.ceil(
            (Number(pendingSignup.lastSentAt || 0) + SIGNUP_OTP_RESEND_COOLDOWN_SECONDS * 1000 - now) / 1000
        );

        if (secondsUntilResend > 0) {
            return res.status(429).json({
                message: `Please wait ${secondsUntilResend} seconds before requesting another code.`,
                resendAvailableIn: secondsUntilResend
            });
        }

        if (Number(pendingSignup.resendCount || 0) >= SIGNUP_OTP_MAX_RESENDS) {
            return res.status(429).json({ message: "Too many verification emails requested. Please sign up again." });
        }

        const previousTtl = await redisClient.ttl(pendingSignupKey(verificationId));
        const otp = generateOtp();
        const updatedPendingSignup = {
            ...pendingSignup,
            otpHash: hashOtp(pendingSignup.emailId, otp),
            attempts: 0,
            resendCount: Number(pendingSignup.resendCount || 0) + 1,
            lastSentAt: now
        };

        await setPendingSignup(verificationId, updatedPendingSignup);

        const emailSent = await sendSignupOtpEmail(
            pendingSignup.emailId,
            otp,
            pendingSignup.firstName,
            Math.ceil(SIGNUP_OTP_TTL_SECONDS / 60)
        );

        if (!emailSent) {
            if (previousTtl > 0) {
                await setPendingSignup(verificationId, pendingSignup, previousTtl);
            } else {
                await clearPendingSignup(verificationId, pendingSignup.emailId);
            }

            return res.status(502).json({ message: "Could not resend verification email. Please try again." });
        }

        res.status(200).json({
            success: true,
            verificationId,
            emailId: pendingSignup.emailId,
            maskedEmail: maskEmail(pendingSignup.emailId),
            expiresIn: SIGNUP_OTP_TTL_SECONDS,
            resendAvailableIn: SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
            message: "A new verification code has been sent."
        });

    } catch (error) {
        console.error("Resend Signup OTP Error:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

const login = async (req, res) => {
    try {
        const emailId = normalizeEmail(req.body.emailId);
        const { password } = req.body;

        if (!emailId || !password) {
            return res.status(400).json({ message: "Invalid Credentials" });
        }

        const user = await User.findOne({ emailId });

        if (!user) {
            return res.status(401).json({ message: "Invalid Login Credentials" });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).json({ message: "Invalid Login Credentials" });
        }

        const token = generateToken(user._id, user.emailId);
        setAuthCookie(res, token);

        res.status(200).json({
            success: true,
            user: {
                ...buildUserResponse(user),
                meetingHistory: user.meetingHistory
            },
            message: "Logged in successfully"
        });

    } catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

const logout = async (req, res) => {
    try {
        const { token } = req.cookies;

        if (!token) {
            return res.status(200).json({ message: "Already logged out" });
        }

        const payload = jwt.decode(token);

        if (payload) {
            await redisClient.set(`token:${token}`, "Blocked");
            await redisClient.expireAt(`token:${token}`, payload.exp);
        }

        res.clearCookie("token");

        res.status(200).json({ message: "Logged Out Successfully" });

    } catch (error) {
        console.error("Logout Error:", error);
        res.status(500).json({ message: "Logout Failed" });
    }
};

const getCurrentUser = async (req, res) => {
    try {
        const user = req.user;

        res.status(200).json({
            success: true,
            user: buildUserResponse(user)
        });
    } catch (error) {
        res.status(500).json({ message: "Error fetching profile" });
    }
};

module.exports = { register, verifySignupOtp, resendSignupOtp, login, logout, getCurrentUser };
