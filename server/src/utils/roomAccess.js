const jwt = require("jsonwebtoken");
const Meeting = require("../models/meeting");
const User = require("../models/user");
const redisClient = require("../config/redis");
const {
    CANDIDATE_COOKIE_NAME,
    normalizeEmail,
    parseCookieHeader,
    verifyCandidateToken
} = require("./candidateSession");

const getRecruiterPayloadFromToken = async (token) => {
    if (!token || !process.env.JWT_KEY) return null;

    try {
        const isBlocked = await redisClient.exists(`token:${token}`);
        if (isBlocked) return null;

        return jwt.verify(token, process.env.JWT_KEY);
    } catch {
        return null;
    }
};

const getMeetingForAccess = async (roomId) => {
    return Meeting.findOne({ roomId })
        .populate("hostId", "firstName lastName emailId")
        .populate("candidateId", "firstName lastName email");
};

const buildMeetingPreview = (meeting) => ({
    roomId: meeting.roomId,
    title: meeting.title,
    description: meeting.description,
    scheduledAt: meeting.scheduledAt,
    hostName: meeting.hostId
        ? `${meeting.hostId.firstName || ""} ${meeting.hostId.lastName || ""}`.trim() || "Host"
        : "Host"
});

const buildCandidateResponse = (candidateSession) => ({
    email: candidateSession.email,
    name: candidateSession.name,
    picture: candidateSession.picture
});

const resolveRoomAccess = async ({ roomId, cookies = {} }) => {
    const meeting = await getMeetingForAccess(roomId);

    if (!meeting) {
        return { allowed: false, reason: "not_found", meeting: null };
    }

    const meetingHostId = (meeting.hostId?._id || meeting.hostId || "").toString();
    const recruiterPayload = await getRecruiterPayloadFromToken(cookies.token);
    const recruiterId = (recruiterPayload?._id || recruiterPayload?.userId || recruiterPayload?.id || "").toString();

    if (recruiterId && recruiterId === meetingHostId) {
        const user = await User.findById(recruiterId).select("-password");

        if (user) {
            return {
                allowed: true,
                role: "host",
                meeting,
                user
            };
        }
    }

    const candidateSession = verifyCandidateToken(cookies[CANDIDATE_COOKIE_NAME]);
    const invitedEmail = normalizeEmail(meeting.guestEmail || meeting.candidateId?.email);

    if (
        candidateSession &&
        candidateSession.roomId === meeting.roomId &&
        candidateSession.meetingId === meeting._id.toString() &&
        normalizeEmail(candidateSession.email) === invitedEmail
    ) {
        return {
            allowed: true,
            role: "candidate",
            meeting,
            candidate: candidateSession
        };
    }

    return {
        allowed: false,
        reason: "candidate_auth_required",
        meeting
    };
};

const resolveRoomAccessFromRequest = (req, roomId) => {
    return resolveRoomAccess({ roomId, cookies: req.cookies || {} });
};

const resolveRoomAccessFromSocket = (socket, roomId) => {
    const cookies = parseCookieHeader(socket.handshake.headers.cookie || "");
    return resolveRoomAccess({ roomId, cookies });
};

const requireRoomAccess = async (req, res, next) => {
    try {
        const access = await resolveRoomAccessFromRequest(req, req.params.roomId);

        if (!access.meeting) {
            return res.status(404).json({ message: "Meeting not found" });
        }

        if (!access.allowed) {
            return res.status(401).json({
                message: "Google authentication is required to join this interview.",
                requiresGoogleAuth: true,
                meeting: buildMeetingPreview(access.meeting)
            });
        }

        req.roomAccess = access;
        req.meeting = access.meeting;
        next();
    } catch (error) {
        console.error("Room Access Error:", error);
        res.status(500).json({ message: "Could not verify room access" });
    }
};

module.exports = {
    buildCandidateResponse,
    buildMeetingPreview,
    requireRoomAccess,
    resolveRoomAccess,
    resolveRoomAccessFromRequest,
    resolveRoomAccessFromSocket
};
