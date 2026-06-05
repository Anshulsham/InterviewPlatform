const crypto = require("crypto");
const Meeting = require("../models/meeting");
const redisClient = require("../config/redis");
const {
    CANDIDATE_COOKIE_NAME,
    getCandidateCookieOptions,
    getClearCandidateCookieOptions,
    normalizeEmail,
    signCandidateToken
} = require("../utils/candidateSession");
const {
    buildCandidateResponse,
    buildMeetingPreview,
    resolveRoomAccessFromRequest
} = require("../utils/roomAccess");

const OAUTH_STATE_TTL_SECONDS = 10 * 60;
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo";

const oauthStateKey = (state) => `candidate-oauth:state:${state}`;

const getClientUrl = () => (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
const getServerUrl = () => (process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");
const getGoogleRedirectUri = () => process.env.GOOGLE_OAUTH_REDIRECT_URI || `${getServerUrl()}/api/candidate-auth/google/callback`;

const appendAuthError = (returnTo, authError) => {
    const url = new URL(returnTo);
    url.searchParams.set("candidateAuth", authError);
    return url.toString();
};

const buildReturnTo = (roomId) => `${getClientUrl()}/room/${encodeURIComponent(roomId)}`;

const requireGoogleConfig = () => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured.");
    }
};

const decodeJwtPayload = (token) => {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return {};

    const normalizedPayload = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const paddedPayload = normalizedPayload.padEnd(
        normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
        "="
    );

    return JSON.parse(Buffer.from(paddedPayload, "base64").toString("utf8"));
};

const exchangeCodeForTokens = async (code) => {
    const body = new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: getGoogleRedirectUri(),
        grant_type: "authorization_code"
    });

    const response = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error_description || data.error || "Google token exchange failed.");
    }

    return data;
};

const verifyGoogleIdToken = async (idToken, expectedNonce) => {
    const tokenInfoUrl = new URL(GOOGLE_TOKEN_INFO_URL);
    tokenInfoUrl.searchParams.set("id_token", idToken);

    const response = await fetch(tokenInfoUrl);
    const tokenInfo = await response.json();

    if (!response.ok) {
        throw new Error(tokenInfo.error_description || tokenInfo.error || "Google token verification failed.");
    }

    const decodedPayload = decodeJwtPayload(idToken);
    const issuer = tokenInfo.iss || decodedPayload.iss;
    const audience = tokenInfo.aud || decodedPayload.aud;
    const nonce = tokenInfo.nonce || decodedPayload.nonce;
    const emailVerified = tokenInfo.email_verified === true || tokenInfo.email_verified === "true";

    if (!["accounts.google.com", "https://accounts.google.com"].includes(issuer)) {
        throw new Error("Invalid Google issuer.");
    }

    if (audience !== process.env.GOOGLE_CLIENT_ID) {
        throw new Error("Invalid Google OAuth audience.");
    }

    if (nonce !== expectedNonce) {
        throw new Error("Invalid Google OAuth nonce.");
    }

    if (!emailVerified) {
        throw new Error("Google account email is not verified.");
    }

    return {
        sub: tokenInfo.sub || decodedPayload.sub,
        email: normalizeEmail(tokenInfo.email || decodedPayload.email),
        name: tokenInfo.name || decodedPayload.name || "Candidate",
        picture: tokenInfo.picture || decodedPayload.picture || ""
    };
};

exports.startGoogleOAuth = async (req, res) => {
    try {
        requireGoogleConfig();

        const roomId = String(req.query.roomId || "").trim();
        if (!roomId) {
            return res.status(400).json({ message: "Room ID is required." });
        }

        const meeting = await Meeting.findOne({ roomId });
        if (!meeting) {
            return res.status(404).json({ message: "Meeting not found." });
        }

        const state = crypto.randomBytes(32).toString("hex");
        const nonce = crypto.randomBytes(24).toString("hex");
        const returnTo = buildReturnTo(roomId);

        await redisClient.setEx(oauthStateKey(state), OAUTH_STATE_TTL_SECONDS, JSON.stringify({
            roomId,
            returnTo,
            nonce,
            createdAt: Date.now()
        }));

        const authUrl = new URL(GOOGLE_AUTH_URL);
        authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
        authUrl.searchParams.set("redirect_uri", getGoogleRedirectUri());
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("scope", "openid email profile");
        authUrl.searchParams.set("state", state);
        authUrl.searchParams.set("nonce", nonce);
        authUrl.searchParams.set("prompt", "select_account");
        authUrl.searchParams.set("access_type", "online");

        res.redirect(authUrl.toString());
    } catch (error) {
        console.error("Candidate Google OAuth Start Error:", error);
        res.status(500).json({ message: "Could not start Google authentication." });
    }
};

exports.handleGoogleCallback = async (req, res) => {
    let returnTo = getClientUrl();

    try {
        requireGoogleConfig();

        const { code, state, error } = req.query;
        const stateValue = String(state || "");

        if (stateValue) {
            const rawState = await redisClient.get(oauthStateKey(stateValue));
            if (rawState) {
                const pendingOAuth = JSON.parse(rawState);
                returnTo = pendingOAuth.returnTo || returnTo;
            }
        }

        if (error) {
            if (stateValue) await redisClient.del(oauthStateKey(stateValue));
            return res.redirect(appendAuthError(returnTo, "google_denied"));
        }

        if (!code || !stateValue) {
            return res.redirect(appendAuthError(returnTo, "missing_oauth_data"));
        }

        const rawState = await redisClient.get(oauthStateKey(stateValue));
        if (!rawState) {
            return res.redirect(appendAuthError(returnTo, "expired"));
        }

        await redisClient.del(oauthStateKey(stateValue));

        const pendingOAuth = JSON.parse(rawState);
        returnTo = pendingOAuth.returnTo || returnTo;
        const meeting = await Meeting.findOne({ roomId: pendingOAuth.roomId }).populate("candidateId", "email");

        if (!meeting) {
            return res.redirect(appendAuthError(returnTo, "meeting_not_found"));
        }

        const tokens = await exchangeCodeForTokens(code);
        if (!tokens.id_token) {
            return res.redirect(appendAuthError(returnTo, "missing_id_token"));
        }

        const googleProfile = await verifyGoogleIdToken(tokens.id_token, pendingOAuth.nonce);
        const invitedEmail = normalizeEmail(meeting.guestEmail || meeting.candidateId?.email);

        if (!invitedEmail || googleProfile.email !== invitedEmail) {
            res.clearCookie(CANDIDATE_COOKIE_NAME, getClearCandidateCookieOptions());
            return res.redirect(appendAuthError(returnTo, "email_mismatch"));
        }

        const candidateToken = signCandidateToken({ meeting, googleProfile });
        res.cookie(CANDIDATE_COOKIE_NAME, candidateToken, getCandidateCookieOptions());
        res.redirect(returnTo);
    } catch (error) {
        console.error("Candidate Google OAuth Callback Error:", error);
        res.redirect(appendAuthError(returnTo, "callback_failed"));
    }
};

exports.getCandidateRoomSession = async (req, res) => {
    try {
        const { roomId } = req.params;
        const access = await resolveRoomAccessFromRequest(req, roomId);

        if (!access.meeting) {
            return res.status(404).json({ message: "Meeting not found." });
        }

        if (!access.allowed) {
            return res.status(401).json({
                allowed: false,
                requiresGoogleAuth: true,
                meeting: buildMeetingPreview(access.meeting),
                message: "Google authentication is required to join this interview."
            });
        }

        res.status(200).json({
            allowed: true,
            role: access.role,
            meeting: buildMeetingPreview(access.meeting),
            candidate: access.candidate ? buildCandidateResponse(access.candidate) : null
        });
    } catch (error) {
        console.error("Candidate Room Session Error:", error);
        res.status(500).json({ message: "Could not verify candidate session." });
    }
};

exports.logoutCandidate = (req, res) => {
    res.clearCookie(CANDIDATE_COOKIE_NAME, getClearCandidateCookieOptions());
    res.status(200).json({ success: true, message: "Candidate session cleared." });
};
