const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const billingService = require('../services/billingService');

// Create Stripe Checkout Session
const createCheckoutSession = async (req, res) => {
  try {
    const user = req.user;

    // Prevent duplicate subscriptions for already-active paid users
    if (billingService.isActivePaidUser(user)) {
      return res.status(400).json({ error: 'You already have an active subscription.' });
    }

    // Check if user already has a Stripe customer ID
    if (!user.billing.stripeCustomerId) {
      // Create new Stripe customer
      const customer = await stripe.customers.create({
        email: user.emailId,
        name: `${user.firstName} ${user.lastName || ''}`,
        metadata: {
          userId: user._id.toString()
        }
      });

      // Save customer ID to user
      user.billing.stripeCustomerId = customer.id;
      await user.save();
    }

    // Create Checkout Session with subscription_data.metadata (Fix #2 & #6)
    const session = await stripe.checkout.sessions.create({
      customer: user.billing.stripeCustomerId,
      mode: 'subscription',
      line_items: [
        {
          price: process.env.STRIPE_PRICE_ID,
          quantity: 1
        }
      ],
      subscription_data: {
        metadata: {
          userId: user._id.toString()
        }
      },
      success_url: process.env.STRIPE_SUCCESS_URL,
      cancel_url: process.env.STRIPE_CANCEL_URL,
      metadata: {
        userId: user._id.toString()
      }
    });

    // Store checkout session ID temporarily
    user.billing.stripeCheckoutSessionId = session.id;
    await user.save();

    res.json({ url: session.url });
  } catch (error) {
    console.error('Error creating checkout session:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
};

// Handle Stripe Webhook (Fix #1 #4 #7 #8)
const handleWebhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    const result = await billingService.handleStripeWebhookEvent(event, stripe);

    if (result.alreadyProcessed) {
      console.log(`Stripe webhook already processed: ${event.id}`);
      return res.json({ received: true });
    }

    if (!result.handled) {
      console.warn(`Unhandled Stripe event type: ${event.type}`);
      return res.json({ received: true });
    }

    console.log(`Stripe webhook ${event.type} processed for user: ${result.user?._id || 'unknown'}`);
    return res.json({ received: true });
  } catch (error) {
    console.error('Error handling webhook event:', error);
    return res.status(500).json({ error: 'Failed to process webhook event' });
  }
};

// Get Billing Status
const getBillingStatus = async (req, res) => {
  try {
    let user = req.user;
    user = await billingService.syncBillingStatusFromStripe(user, stripe);
    const response = billingService.buildBillingResponse(user);

    res.json(response);
  } catch (error) {
    console.error('Error getting billing status:', error);
    res.status(500).json({ error: 'Failed to get billing status' });
  }
};

// Create Portal Session (for managing subscription)
const createPortalSession = async (req, res) => {
  try {
    const user = req.user;

    if (!user.billing.stripeCustomerId) {
      return res.status(400).json({ error: 'No billing information found' });
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.billing.stripeCustomerId,
      return_url: `${process.env.CLIENT_URL}/dashboard`
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('Error creating portal session:', error);
    res.status(500).json({ error: 'Failed to create portal session' });
  }
};

module.exports = {
  createCheckoutSession,
  handleWebhook,
  getBillingStatus,
  createPortalSession
};
