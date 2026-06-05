const jwt = require("jsonwebtoken");

const CANDIDATE_COOKIE_NAME = "candidateToken";
const DEFAULT_CANDIDATE_SESSION_SECONDS = 4 * 60 * 60;

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

const getCandidateJwtSecret = () => process.env.CANDIDATE_JWT_SECRET || process.env.JWT_KEY;

const getCandidateSessionSeconds = () => {
    const configuredSeconds = Number(process.env.CANDIDATE_SESSION_SECONDS);
    return Number.isFinite(configuredSeconds) && configuredSeconds > 0
        ? configuredSeconds
        : DEFAULT_CANDIDATE_SESSION_SECONDS;
};

const getCandidateCookieOptions = () => ({
    httpOnly: true,
    maxAge: getCandidateSessionSeconds() * 1000,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax"
});

const getClearCandidateCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax"
});

const signCandidateToken = ({ meeting, googleProfile }) => {
    const secret = getCandidateJwtSecret();
    if (!secret) {
        throw new Error("CANDIDATE_JWT_SECRET or JWT_KEY must be configured.");
    }

    return jwt.sign(
        {
            role: "candidate",
            meetingId: meeting._id.toString(),
            roomId: meeting.roomId,
            candidateId: meeting.candidateId ? meeting.candidateId.toString() : undefined,
            email: normalizeEmail(googleProfile.email),
            name: googleProfile.name,
            picture: googleProfile.picture,
            googleSub: googleProfile.sub
        },
        secret,
        { expiresIn: getCandidateSessionSeconds() }
    );
};

const verifyCandidateToken = (token) => {
    if (!token) return null;

    const secret = getCandidateJwtSecret();
    if (!secret) return null;

    try {
        const payload = jwt.verify(token, secret);
        return payload?.role === "candidate" ? payload : null;
    } catch {
        return null;
    }
};

const parseCookieHeader = (cookieHeader = "") => {
    return cookieHeader
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .reduce((cookies, part) => {
            const separatorIndex = part.indexOf("=");
            if (separatorIndex === -1) return cookies;

            const key = part.slice(0, separatorIndex).trim();
            const value = part.slice(separatorIndex + 1).trim();
            cookies[key] = decodeURIComponent(value);
            return cookies;
        }, {});
};

module.exports = {
    CANDIDATE_COOKIE_NAME,
    normalizeEmail,
    getCandidateCookieOptions,
    getClearCandidateCookieOptions,
    signCandidateToken,
    verifyCandidateToken,
    parseCookieHeader
};
