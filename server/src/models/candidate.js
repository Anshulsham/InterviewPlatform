const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema({
    firstName: {
        type: String,
        required: true,
        trim: true
    },
    lastName: {
        type: String,
        trim: true
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },
    phone: {
        type: String,
        trim: true
    },
    resumeUrl: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['Sourced', 'Screening', 'Interviewing', 'Offered', 'Hired', 'Rejected'],
        default: 'Sourced'
    },
    skills: [{
        type: String,
        trim: true
    }],
    notes: {
        type: String,
        default: ''
    },
    recruiterId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, { timestamps: true });

module.exports = mongoose.model('Candidate', candidateSchema);
