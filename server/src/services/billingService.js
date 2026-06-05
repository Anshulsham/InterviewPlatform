const User = require('../models/user');

const isActivePaidUser = (user) => {
  return user.billing?.status === 'active' && (!user.billing.paidUntil || new Date(user.billing.paidUntil) > new Date());
};

const findUserByCustomer = async (customerId) => {
  if (!customerId) return null;
  return await User.findOne({ 'billing.stripeCustomerId': customerId });
};

const findUserBySubscriptionId = async (subscriptionId) => {
  if (!subscriptionId) return null;
  return await User.findOne({ 'billing.stripeSubscriptionId': subscriptionId });
};

const findUserFromSession = async (session) => {
  if (!session) return null;

  let user = null;
  const userId = session.metadata?.userId;

  if (userId) {
    user = await User.findById(userId);
  }

  if (!user && session.customer) {
    user = await findUserByCustomer(session.customer);
  }

  return user;
};

const recordWebhook = async (user, eventId) => {
  user.billing.webhookProcessedIds = user.billing.webhookProcessedIds || [];
  if (!user.billing.webhookProcessedIds.includes(eventId)) {
    user.billing.webhookProcessedIds.push(eventId);
  }
  await user.save();
};

const setSubscriptionDates = (user, subscription) => {
  if (!subscription) return;
  if (subscription.current_period_end) {
    user.billing.paidUntil = new Date(subscription.current_period_end * 1000);
  }
};

const updateUserBillingFromSubscription = (user, subscription) => {
  if (!user || !subscription) return;

  if (['active', 'trialing'].includes(subscription.status)) {
    user.billing.status = 'active';
  } else if (['past_due', 'unpaid', 'incomplete', 'incomplete_expired'].includes(subscription.status)) {
    user.billing.status = 'past_due';
  } else if (subscription.status === 'canceled') {
    user.billing.status = 'canceled';
  }

  if (subscription.cancel_at_period_end) {
    user.billing.status = 'active';
    user.billing.cancelAtPeriodEnd = true;
  } else {
    user.billing.cancelAtPeriodEnd = false;
  }

  if (subscription.id) {
    user.billing.stripeSubscriptionId = subscription.id;
  }

  setSubscriptionDates(user, subscription);
};

const handleStripeWebhookEvent = async (event, stripe) => {
  const eventId = event.id;
  const type = event.type;

  const existingUser = await User.findOne({ 'billing.webhookProcessedIds': eventId });
  if (existingUser) {
    return { alreadyProcessed: true };
  }

  const saveUserAndAcknowledge = async (user) => {
    if (!user) return { handled: false };
    await recordWebhook(user, eventId);
    return { handled: true };
  };

  if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object;
    const user = await findUserFromSession(session);
    if (!user) return { handled: false };

    user.billing.stripeSubscriptionId = session.subscription || user.billing.stripeSubscriptionId;
    user.billing.plan = 'premium';
    user.billing.status = 'active';

    if (session.subscription) {
      const subscription = await stripe.subscriptions.retrieve(session.subscription);
      setSubscriptionDates(user, subscription);
    }

    if (!user.billing.paidUntil) {
      user.billing.paidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    }

    await recordWebhook(user, eventId);
    return { handled: true, user };
  }

  if (type === 'checkout.session.async_payment_failed') {
    const session = event.data.object;
    const user = await findUserFromSession(session);
    if (!user) return { handled: false };

    user.billing.status = 'past_due';
    await recordWebhook(user, eventId);
    return { handled: true, user };
  }

  if (type === 'customer.subscription.updated' || type === 'customer.subscription.created') {
    const subscription = event.data.object;
    let user = await findUserByCustomer(subscription.customer);
    if (!user) {
      user = await findUserBySubscriptionId(subscription.id);
    }
    if (!user) return { handled: false };

    updateUserBillingFromSubscription(user, subscription);
    await recordWebhook(user, eventId);
    return { handled: true, user };
  }

  if (type === 'customer.subscription.deleted') {
    const subscription = event.data.object;
    let user = await findUserByCustomer(subscription.customer);
    if (!user) {
      user = await findUserBySubscriptionId(subscription.id);
    }
    if (!user) return { handled: false };

    user.billing.status = 'canceled';
    if (subscription.current_period_end) {
      user.billing.paidUntil = new Date(subscription.current_period_end * 1000);
    } else {
      user.billing.paidUntil = null;
    }
    user.billing.stripeSubscriptionId = user.billing.stripeSubscriptionId === subscription.id ? null : user.billing.stripeSubscriptionId;

    await recordWebhook(user, eventId);
    return { handled: true, user };
  }

  if (type === 'invoice.payment_failed') {
    const invoice = event.data.object;
    let user = await findUserByCustomer(invoice.customer);
    if (!user && invoice.subscription_metadata?.userId) {
      user = await User.findById(invoice.subscription_metadata.userId);
    }
    if (!user) return { handled: false };

    user.billing.status = 'past_due';
    await recordWebhook(user, eventId);
    return { handled: true, user };
  }

  if (type === 'payment_intent.payment_failed') {
    const paymentIntent = event.data.object;
    const user = await findUserByCustomer(paymentIntent.customer);
    if (!user) return { handled: false };

    user.billing.status = 'past_due';
    await recordWebhook(user, eventId);
    return { handled: true, user };
  }

  return { handled: false };
};

const syncBillingStatusFromStripe = async (user, stripe) => {
  if (user.billing.status === 'active') {
    return user;
  }

  if (!user.billing.stripeCheckoutSessionId) {
    return user;
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(user.billing.stripeCheckoutSessionId);
    if (session.status === 'complete' && session.payment_status === 'paid') {
      user.billing.plan = 'premium';
      user.billing.status = 'active';
      user.billing.stripeSubscriptionId = session.subscription || user.billing.stripeSubscriptionId;

      if (session.subscription) {
        const subscription = await stripe.subscriptions.retrieve(session.subscription);
        setSubscriptionDates(user, subscription);
      }

      if (!user.billing.paidUntil) {
        user.billing.paidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      }

      await user.save();
    }
  } catch (error) {
    console.error('Stripe session check failed (non-blocking):', error.message);
  }

  return user;
};

const buildBillingResponse = (user) => {
  const paidUntilValid = user.billing.paidUntil && new Date(user.billing.paidUntil) > new Date();

  return {
    isPaid: user.billing.status === 'active' && paidUntilValid,
    plan: user.billing.plan,
    status: user.billing.status,
    paidUntil: user.billing.paidUntil
  };
};

module.exports = {
  isActivePaidUser,
  findUserByCustomer,
  findUserBySubscriptionId,
  findUserFromSession,
  recordWebhook,
  setSubscriptionDates,
  updateUserBillingFromSubscription,
  handleStripeWebhookEvent,
  syncBillingStatusFromStripe,
  buildBillingResponse
};