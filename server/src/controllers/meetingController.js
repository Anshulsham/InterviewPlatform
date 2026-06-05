const Meeting = require('../models/meeting');
const { sendInvitationEmail, sendNotesEmail, sendProofEmail } = require('../utils/emailService');

// Helper to generate a short, unique Room ID
const generateRoomId = () => {
    return Math.random().toString(36).substring(2, 9) + '-' + Math.random().toString(36).substring(2, 9);
};

// --- 1. Schedule a New Meeting ---
exports.scheduleMeeting = async (req, res) => {
    try {
        const { title, description, candidateId, scheduledAt } = req.body;
        
        const userPayload = req.user || {};
        const hostId = userPayload._id || userPayload.userId || userPayload.id;

        if (!title || !candidateId || !scheduledAt) {
            return res.status(400).json({ message: "Please fill in all required fields" });
        }

        let roomId = generateRoomId();
        let existing = await Meeting.findOne({ roomId });
        while (existing) {
            roomId = generateRoomId();
            existing = await Meeting.findOne({ roomId });
        }

        // Fetch Candidate
        const Candidate = require('../models/candidate');
        const candidate = await Candidate.findById(candidateId);
        if (!candidate) {
            return res.status(404).json({ message: "Candidate not found" });
        }

        // Scheduling Algorithm: Prevent double-booking (Check if host has a meeting within 30 mins)
        const proposedTime = new Date(scheduledAt);
        const thirtyMinsBefore = new Date(proposedTime.getTime() - 30 * 60000);
        const thirtyMinsAfter = new Date(proposedTime.getTime() + 30 * 60000);

        const overlappingMeeting = await Meeting.findOne({
            hostId,
            scheduledAt: { $gte: thirtyMinsBefore, $lte: thirtyMinsAfter }
        });

        if (overlappingMeeting) {
            return res.status(400).json({ 
                message: "Scheduling Conflict: You already have an interview scheduled within 30 minutes of this time." 
            });
        }

        const newMeeting = new Meeting({
            hostId,
            recruiterId: hostId,
            roomId,
            title,
            description,
            candidateId,
            guestEmail: candidate.email, // fallback for older email logic
            scheduledAt
        });

        await newMeeting.save();

        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
        const joinLink = `${clientUrl}/room/${roomId}`;

        const formattedTime = new Date(scheduledAt).toLocaleString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        try {
            sendInvitationEmail(candidate.email, joinLink, title, userPayload.firstName || "Host", formattedTime);
        } catch (emailError) {
            console.error("Email sending failed (non-critical):", emailError);
        }

        res.status(201).json({ 
            message: "Meeting scheduled successfully", 
            meeting: newMeeting 
        });

    } catch (error) {
        console.error("Schedule Error:", error);
        res.status(500).json({ message: "Server error while scheduling meeting" });
    }
};

// --- 2. Get Host's Upcoming Meetings ---
exports.getMyMeetings = async (req, res) => {
    try {
        const userPayload = req.user || {};
        const hostId = userPayload._id || userPayload.userId || userPayload.id;

        const meetings = await Meeting.find({ recruiterId: hostId })
            .sort({ scheduledAt: 1 })
            .populate('candidateId', 'firstName lastName email resumeUrl')
            .select('-__v'); 

        res.status(200).json({ meetings });
    } catch (error) {
        console.error("Fetch Meetings Error:", error);
        res.status(500).json({ message: "Error fetching meetings" });
    }
};

// --- 3. Get Meeting Data (CLEANED UP) ---
exports.getMeetingByRoomId = async (req, res) => {
    try {
        const { roomId } = req.params;
        const meeting = req.meeting || await Meeting.findOne({ roomId })
            .populate('hostId', 'firstName lastName emailId')
            .populate('candidateId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({ message: "Meeting not found" });
        }

        const isHost = req.roomAccess?.role === 'host';

        const safeData = {
            _id: meeting._id,
            roomId: meeting.roomId,
            title: meeting.title,
            description: meeting.description,
            scheduledAt: meeting.scheduledAt,
            hostId: meeting.hostId, 
            candidateId: meeting.candidateId,
            codeContent: meeting.codeContent,
            isHost: isHost 
        };

        res.status(200).json({ meeting: safeData });

    } catch (error) {
        console.error("Get Meeting Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// --- 4. Save Meeting Data (CLEANED UP) ---
exports.saveMeeting = async (req, res) => {
    try {
        const { roomId } = req.params;
        const { codeContent } = req.body; 
        
        const meeting = req.meeting || await Meeting.findOne({ roomId });
        if (!meeting) {
            return res.status(404).json({ message: 'Meeting not found' });
        }

        if (codeContent !== undefined) {
            meeting.codeContent = codeContent;
            await meeting.save();
        }

        res.json({ success: true, message: 'Code saved successfully' });

    } catch (error) {
        console.error("Save Meeting Error:", error);
        res.status(500).json({ message: 'Server error' });
    }
};

// --- 4.5. Submit Feedback ---
exports.submitFeedback = async (req, res) => {
    try {
        const { roomId } = req.params;
        const { rating, technicalSkills, communication, comments } = req.body;
        
        const meeting = await Meeting.findOne({ roomId });
        if (!meeting) {
            return res.status(404).json({ message: 'Meeting not found' });
        }

        const userPayload = req.user || {};
        const currentUserId = (userPayload._id || userPayload.userId || userPayload.id || "").toString();
        const meetingHostId = (meeting.hostId || meeting.recruiterId || "").toString();

        if (currentUserId !== meetingHostId) {
            return res.status(403).json({ message: "Unauthorized. Only the host can submit feedback." });
        }

        meeting.feedback = { rating, technicalSkills, communication, comments };
        meeting.status = 'completed';
        await meeting.save();

        res.json({ success: true, message: 'Feedback saved successfully' });
    } catch (error) {
        console.error("Submit Feedback Error:", error);
        res.status(500).json({ message: 'Server error' });
    }
};

// --- 5. [FIXED & VERIFIED] Email Private Notes ---
exports.emailMeetingNotes = async (req, res) => {
    try {
        const { roomId } = req.params;
        const { notesContent } = req.body;

        // [FIX] Populate 'emailId', NOT 'email'
        const meeting = await Meeting.findOne({ roomId }).populate('hostId', 'firstName lastName emailId');
        
        if (!meeting) {
            return res.status(404).json({ message: "Meeting not found" });
        }

        // Security Check
        const userPayload = req.user || {}; 
        const currentUserId = (userPayload._id || userPayload.userId || userPayload.id || "").toString();
        const meetingHostId = (meeting.hostId._id || meeting.hostId).toString();

        if (currentUserId !== meetingHostId) {
            return res.status(403).json({ message: "Unauthorized. Only the host can email notes." });
        }

        // --- ROBUST EMAIL RETRIEVAL (Schema Aware) ---
        // 1. Try DB (using correct field name 'emailId')
        let hostEmail = meeting.hostId.emailId;

        // 2. Try Token fallback (checking both common spellings just in case)
        if (!hostEmail) {
            console.log("⚠️ 'emailId' missing in DB populate, trying Token.");
            hostEmail = userPayload.emailId || userPayload.email;
        }

        // 3. Safety Block
        if (!hostEmail) {
            console.error("❌ Email Error: No 'emailId' found for Host ID:", meetingHostId);
            return res.status(400).json({ message: "Your account has no email linked. Cannot send notes." });
        }

        const hostName = meeting.hostId.firstName || "Host";
        const candidateEmail = meeting.guestEmail;
        const meetingTitle = meeting.title;
        const scheduledAt = meeting.scheduledAt;

        const success = await sendNotesEmail(
            hostEmail, 
            hostName, 
            candidateEmail, 
            meetingTitle, 
            scheduledAt, 
            notesContent
        );

        if (success) {
            res.status(200).json({ success: true, message: "Notes emailed successfully" });
        } else {
            res.status(500).json({ success: false, message: "Failed to send email via service" });
        }

    } catch (error) {
        console.error("Email Notes Controller Error:", error);
        res.status(500).json({ message: "Server error sending notes" });
    }
};

// --- 7. Send Official Feedback Audit Proof ---
exports.sendFeedbackProof = async (req, res) => {
    try {
        const { id } = req.params;
        const { recipientEmail } = req.body;

        if (!recipientEmail) {
            return res.status(400).json({ message: "Recipient email is required" });
        }

        const meeting = await Meeting.findById(id)
            .populate('candidateId')
            .populate('recruiterId', 'firstName lastName email emailId');

        if (!meeting) {
            return res.status(404).json({ message: "Meeting record not found" });
        }

        const success = await sendProofEmail(recipientEmail, meeting);

        if (success) {
            return res.status(200).json({ success: true, message: "Official evaluation proof dispatched successfully" });
        } else {
            return res.status(500).json({ success: false, message: "Failed to dispatch audit proof email" });
        }
    } catch (error) {
        console.error("Send Feedback Proof Error:", error);
        return res.status(500).json({ message: "Server error while processing proof request" });
    }
};
