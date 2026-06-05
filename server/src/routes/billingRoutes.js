const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  createCheckoutSession,
  getBillingStatus,
  createPortalSession
} = require('../controllers/billingController');

// NOTE: Webhook route is mounted directly in server/index.js BEFORE express.json()
// to ensure Stripe receives the raw body for signature verification.

// POST /api/billing/create-checkout-session - Requires auth
router.post('/create-checkout-session', authMiddleware, createCheckoutSession);

// GET /api/billing/status - Requires auth
router.get('/status', authMiddleware, getBillingStatus);

// POST /api/billing/create-portal-session - Requires auth
router.post('/create-portal-session', authMiddleware, createPortalSession);

module.exports = router;
