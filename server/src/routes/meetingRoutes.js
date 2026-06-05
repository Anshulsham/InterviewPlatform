const express = require('express');
const router = express.Router();

// --- 1. MIDDLEWARE IMPORTS ---
const authMiddleware = require('../middleware/authMiddleware'); // Strict (Login Required)
const requirePaidUser = require('../middleware/requirePaidUser'); // Paid subscription required
const { requireRoomAccess } = require('../utils/roomAccess');

// --- 2. CONTROLLER IMPORTS ---
const { 
    scheduleMeeting, 
    getMyMeetings, 
    getMeetingByRoomId,
    saveMeeting,
    emailMeetingNotes, // <--- [NEW] Import the email controller
    submitFeedback,
    sendFeedbackProof
} = require('../controllers/meetingController');

// --- 3. ROUTES ---

// POST /api/meetings/schedule (Protected + Paid)
router.post('/schedule', authMiddleware, requirePaidUser, scheduleMeeting);

// GET /api/meetings/my-meetings (Protected + Paid)
router.get('/my-meetings', authMiddleware, requirePaidUser, getMyMeetings);

// GET /api/meetings/:roomId (Host or Google-authenticated invited candidate)
router.get('/:roomId', requireRoomAccess, getMeetingByRoomId);

// PUT /api/meetings/:roomId/save (Host or Google-authenticated invited candidate)
router.put('/:roomId/save', requireRoomAccess, saveMeeting);

// POST /api/meetings/:roomId/email-notes (Protected)
// [NEW] Only the Host can trigger the email dispatch.
router.post('/:roomId/email-notes', authMiddleware, emailMeetingNotes);

// POST /api/meetings/:roomId/feedback (Protected + Paid)
router.post('/:roomId/feedback', authMiddleware, requirePaidUser, submitFeedback);

// POST /api/meetings/:id/send-proof (Protected)
router.post('/:id/send-proof', authMiddleware, sendFeedbackProof);

module.exports = router;
