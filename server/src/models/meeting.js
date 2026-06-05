const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
    // --- EXISTING FIELDS (Do not touch) ---
    hostId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    roomId: {
        type: String,
        required: true,
        unique: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        default: ''
    },
    guestEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },
    scheduledAt: {
        type: Date,
        required: true
    },

    // --- NEW FIELDS (The Persistent Memory) ---
    // 1. Stores the Shared Code (Public to Room)
    codeContent: {
        type: String,
        default: "// Welcome to the interview. Start coding here...", 
    },
    // 2. Stores the Host's Feedback (Private to Host)
    feedback: {
        rating: { type: Number, min: 1, max: 5 },
        technicalSkills: { type: String, default: "" },
        communication: { type: String, default: "" },
        comments: { type: String, default: "" }
    },
    // 3. Recruiter/Candidate Logic
    recruiterId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    candidateId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Candidate'
    },
    status: {
        type: String,
        enum: ['scheduled', 'completed', 'cancelled'],
        default: 'scheduled'
    }
}, { timestamps: true });

module.exports = mongoose.model('Meeting', meetingSchema);