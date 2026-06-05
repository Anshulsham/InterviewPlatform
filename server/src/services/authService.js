const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const redisClient = require('../config/redis');

const SIGNUP_OTP_TTL_SECONDS = Number(process.env.SIGNUP_OTP_TTL_SECONDS) || 10 * 60;
const SIGNUP_OTP_RESEND_COOLDOWN_SECONDS = Number(process.env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS) || 60;
const SIGNUP_OTP_MAX_ATTEMPTS = Number(process.env.SIGNUP_OTP_MAX_ATTEMPTS) || 5;
const SIGNUP_OTP_MAX_RESENDS = Number(process.env.SIGNUP_OTP_MAX_RESENDS) || 5;

const pendingSignupKey = (verificationId) => `signup:verify:${verificationId}`;
const pendingSignupEmailKey = (emailId) => `signup:email:${emailId}`;

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const maskEmail = (email) => {
  const [localPart, domain] = String(email || '').split('@');
  if (!localPart || !domain) return email;

  const visiblePrefix = localPart.slice(0, Math.min(2, localPart.length));
  const visibleSuffix = localPart.length > 3 ? localPart.slice(-1) : '';
  const hiddenLength = Math.max(localPart.length - visiblePrefix.length - visibleSuffix.length, 2);

  return `${visiblePrefix}${'*'.repeat(hiddenLength)}${visibleSuffix}@${domain}`;
};

const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

const getOtpSecret = () => process.env.OTP_SECRET || process.env.JWT_KEY;

const hashOtp = (emailId, otp) => {
  const secret = getOtpSecret();
  if (!secret) throw new Error('OTP_SECRET or JWT_KEY must be configured.');

  return crypto.createHmac('sha256', secret).update(`${emailId}:${otp}`).digest('hex');
};

const isOtpMatch = (emailId, otp, otpHash) => {
  try {
    const expected = Buffer.from(hashOtp(emailId, otp), 'hex');
    const actual = Buffer.from(otpHash, 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
};

const validateSignupInput = ({ firstName, lastName, emailId, password }) => {
  const cleanFirstName = String(firstName || '').trim();
  const cleanLastName = String(lastName || '').trim();
  const cleanEmailId = normalizeEmail(emailId);
  const cleanPassword = String(password || '');

  if (!cleanFirstName || !cleanEmailId || !cleanPassword) {
    return { error: 'Please fill all required fields.' };
  }

  if (cleanFirstName.length < 2 || cleanFirstName.length > 30) {
    return { error: 'First name must be between 2 and 30 characters.' };
  }

  if (cleanLastName && (cleanLastName.length < 2 || cleanLastName.length > 30)) {
    return { error: 'Last name must be between 2 and 30 characters.' };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmailId)) {
    return { error: 'Please enter a valid email address.' };
  }

  if (cleanPassword.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  return {
    data: {
      firstName: cleanFirstName,
      lastName: cleanLastName,
      emailId: cleanEmailId,
      password: cleanPassword
    }
  };
};

const readPendingSignup = async (verificationId) => {
  const rawPendingSignup = await redisClient.get(pendingSignupKey(verificationId));
  if (!rawPendingSignup) return null;

  try {
    return JSON.parse(rawPendingSignup);
  } catch {
    await redisClient.del(pendingSignupKey(verificationId));
    return null;
  }
};

const clearPendingSignup = async (verificationId, emailId) => {
  await redisClient.del(pendingSignupKey(verificationId));
  if (emailId) {
    await redisClient.del(pendingSignupEmailKey(emailId));
  }
};

const setPendingSignup = async (verificationId, pendingSignup, ttlSeconds = SIGNUP_OTP_TTL_SECONDS) => {
  await redisClient.setEx(pendingSignupKey(verificationId), ttlSeconds, JSON.stringify(pendingSignup));
  await redisClient.setEx(pendingSignupEmailKey(pendingSignup.emailId), ttlSeconds, verificationId);
};

const buildUserResponse = (user) => ({
  _id: user._id,
  firstName: user.firstName,
  emailId: user.emailId,
  role: user.role,
  emailVerified: user.emailVerified,
  preferences: user.preferences,
  billing: {
    isPaid: user.billing?.status === 'active',
    plan: user.billing?.plan || 'free',
    status: user.billing?.status || 'unpaid',
    paidUntil: user.billing?.paidUntil || null
  }
});

const generateToken = (userId, email) => {
  return jwt.sign({ _id: userId, emailId: email }, process.env.JWT_KEY, { expiresIn: 60 * 60 * 24 });
};

const setAuthCookie = (res, token) => {
  res.cookie('token', token, {
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  });
};

module.exports = {
  SIGNUP_OTP_TTL_SECONDS,
  SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
  SIGNUP_OTP_MAX_ATTEMPTS,
  SIGNUP_OTP_MAX_RESENDS,
  normalizeEmail,
  maskEmail,
  generateOtp,
  hashOtp,
  isOtpMatch,
  validateSignupInput,
  readPendingSignup,
  clearPendingSignup,
  setPendingSignup,
  buildUserResponse,
  generateToken,
  setAuthCookie,
  pendingSignupKey,
  pendingSignupEmailKey
};