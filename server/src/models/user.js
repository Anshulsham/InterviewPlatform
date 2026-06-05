const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema({
    // 1. Identity (Standard)
    firstName: {
        type: String,
        required: true,
        minLength: 2,
        maxLength: 30
    },
    lastName: {
        type: String,
        minLength: 2,
        maxLength: 30
    },
    emailId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
        immutable: true, 
    },
    password: {
        type: String, // Hashed
        required: true
    },
    emailVerified: {
        type: Boolean,
        default: false
    },
    emailVerifiedAt: {
        type: Date
    },

    // 2. Interviewer Preferences (Platform Specific)
    // This allows the code editor to load with their preferred settings automatically.
    preferences: {
        defaultTheme: { type: String, default: 'dracula' }, // e.g., vs-dark, monokai
        defaultLanguage: { type: String, default: 'javascript' }, // e.g., python, cpp
        defaultMicOn: { type: Boolean, default: true },
        defaultVideoOn: { type: Boolean, default: true }
    },

    // 3. Meeting History (Contextual)
    // We don't just save ID; we save the "Label" so the dashboard is useful.
    meetingHistory: [{
        meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting' }, // Link to full meeting data
        roomId: String, // The code used (e.g., "abc-123")
        candidateName: { type: String, default: 'Anonymous' }, // The name guest entered
        date: { type: Date, default: Date.now }
    }],

    // 4. Billing (Stripe Subscription)
    billing: {
        stripeCustomerId: String,
        stripeSubscriptionId: String,
        stripeCheckoutSessionId: String,
        plan: {
            type: String,
            enum: ['free', 'premium'],
            default: 'free'
        },
        status: {
            type: String,
            enum: ['active', 'unpaid', 'canceled', 'past_due'],
            default: 'unpaid'
        },
        paidUntil: Date,
        webhookProcessedIds: [String]
    }

}, {
    timestamps: true
});

const User = mongoose.model("User", userSchema);

module.exports = User;
