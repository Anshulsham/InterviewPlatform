// This middleware checks if user is authenticated AND has an active paid subscription
// Note: This should be used AFTER authMiddleware in the chain
const requirePaidUser = (req, res, next) => {
  try {
    // Check if user was authenticated by authMiddleware
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Check if user has active subscription AND hasn't expired (Fix #5)
    const isActive = req.user.billing &&
      req.user.billing.status === 'active' &&
      req.user.billing.paidUntil &&
      new Date() < req.user.billing.paidUntil;

    if (!isActive) {
      return res.status(403).json({
        error: 'Premium feature. Please upgrade your subscription.'
      });
    }

    next();
  } catch (error) {
    console.error('Paid user check error:', error);
    res.status(500).json({ error: 'Authorization error' });
  }
};

module.exports = requirePaidUser;
