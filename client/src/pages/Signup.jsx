import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { registerUser, resendSignupOtp, verifySignupOtp } from '../store/authSlice';
import {
    FaArrowLeft,
    FaArrowRight,
    FaBolt,
    FaEnvelope,
    FaLock,
    FaRedoAlt,
    FaShieldAlt,
    FaUser
} from 'react-icons/fa';

const PENDING_SIGNUP_STORAGE_KEY = 'streamconnect:pending-signup';

const loadPendingSignup = () => {
    if (typeof window === 'undefined') return null;

    try {
        const storedValue = window.localStorage.getItem(PENDING_SIGNUP_STORAGE_KEY);
        if (!storedValue) return null;

        const pendingSignup = JSON.parse(storedValue);
        const resendAvailableAt = Number(pendingSignup.resendAvailableAt || 0);

        return {
            ...pendingSignup,
            resendAvailableIn: Math.max(Math.ceil((resendAvailableAt - Date.now()) / 1000), 0)
        };
    } catch {
        return null;
    }
};

const persistPendingSignup = (pendingSignup) => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PENDING_SIGNUP_STORAGE_KEY, JSON.stringify(pendingSignup));
};

const clearPendingSignup = () => {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(PENDING_SIGNUP_STORAGE_KEY);
};

const formatCooldown = (seconds) => {
    const safeSeconds = Math.max(Number(seconds) || 0, 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = safeSeconds % 60;

    if (!minutes) return `${remainder}s`;
    return `${minutes}:${String(remainder).padStart(2, '0')}`;
};

const Signup = () => {
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        emailId: '',
        password: ''
    });
    const [verification, setVerification] = useState(loadPendingSignup);
    const [otp, setOtp] = useState('');
    const [cooldown, setCooldown] = useState(() => loadPendingSignup()?.resendAvailableIn || 0);
    const [activeAction, setActiveAction] = useState(null);

    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { submitting } = useSelector((state) => state.auth);

    useEffect(() => {
        if (cooldown <= 0) return undefined;

        const timerId = window.setInterval(() => {
            setCooldown((currentValue) => Math.max(currentValue - 1, 0));
        }, 1000);

        return () => window.clearInterval(timerId);
    }, [cooldown]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const storeVerification = (payload) => {
        const pendingSignup = {
            verificationId: payload.verificationId,
            emailId: payload.emailId,
            maskedEmail: payload.maskedEmail,
            resendAvailableIn: payload.resendAvailableIn || 60,
            resendAvailableAt: Date.now() + (payload.resendAvailableIn || 60) * 1000
        };

        setVerification(pendingSignup);
        setCooldown(pendingSignup.resendAvailableIn);
        persistPendingSignup(pendingSignup);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setActiveAction('register');

        try {
            const resultAction = await dispatch(registerUser(formData));

            if (registerUser.fulfilled.match(resultAction) && resultAction.payload?.verificationRequired) {
                storeVerification(resultAction.payload);
                setOtp('');
            }
        } finally {
            setActiveAction(null);
        }
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        if (!verification?.verificationId || otp.length !== 6) return;

        setActiveAction('verify');

        try {
            const resultAction = await dispatch(verifySignupOtp({
                verificationId: verification.verificationId,
                otp
            }));

            if (verifySignupOtp.fulfilled.match(resultAction)) {
                clearPendingSignup();
                setVerification(null);
                navigate('/billing');
            }
        } finally {
            setActiveAction(null);
        }
    };

    const handleResend = async () => {
        if (!verification?.verificationId || cooldown > 0) return;

        setActiveAction('resend');

        try {
            const resultAction = await dispatch(resendSignupOtp({
                verificationId: verification.verificationId
            }));

            if (resendSignupOtp.fulfilled.match(resultAction)) {
                storeVerification(resultAction.payload);
                setOtp('');
                return;
            }

            if (resultAction.payload?.resendAvailableIn) {
                setCooldown(resultAction.payload.resendAvailableIn);
            }
        } finally {
            setActiveAction(null);
        }
    };

    const handleChangeEmail = () => {
        clearPendingSignup();
        setVerification(null);
        setOtp('');
        setCooldown(0);
    };

    if (verification) {
        const isVerifying = submitting && activeAction === 'verify';
        const isResending = submitting && activeAction === 'resend';

        return (
            <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6 relative overflow-hidden font-sans">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-125 h-125 bg-blue-500/10 rounded-full blur-[100px] -z-10 opacity-40 pointer-events-none"></div>

                <div className="w-full max-w-md bg-zinc-900/50 border border-zinc-800 rounded-2xl p-8 backdrop-blur-xl shadow-2xl animate-fade-in-up">
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center justify-center w-12 h-12 bg-zinc-800/50 rounded-xl mb-4 border border-zinc-700">
                            <FaShieldAlt className="text-blue-500 text-xl" />
                        </div>
                        <h2 className="text-2xl font-bold tracking-tight text-white">Verify your email</h2>
                        <p className="text-zinc-400 text-sm mt-2">
                            Enter the 6-digit code sent to <span className="text-zinc-200">{verification.maskedEmail || verification.emailId}</span>
                        </p>
                    </div>

                    <form onSubmit={handleVerify} className="space-y-5">
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Verification Code</label>
                            <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={6}
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="w-full bg-zinc-950/50 border border-zinc-800 text-white px-4 py-4 rounded-xl outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-all placeholder-zinc-600 text-center text-2xl font-semibold tracking-[0.35em]"
                                placeholder="000000"
                                autoFocus
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting || otp.length !== 6}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-3.5 rounded-xl transition-all shadow-lg shadow-blue-900/20 hover:shadow-blue-900/40 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isVerifying ? (
                                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                            ) : (
                                <>
                                    <span>Verify Account</span>
                                    <FaArrowRight size={14} />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-5 grid grid-cols-1 gap-3">
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={submitting || cooldown > 0}
                            className="w-full border border-zinc-800 hover:border-zinc-700 bg-zinc-950/30 text-zinc-200 font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isResending ? (
                                <span className="w-4 h-4 border-2 border-zinc-500 border-t-white rounded-full animate-spin"></span>
                            ) : (
                                <>
                                    <FaRedoAlt size={13} />
                                    <span>{cooldown > 0 ? `Resend in ${formatCooldown(cooldown)}` : 'Send new code'}</span>
                                </>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={handleChangeEmail}
                            disabled={submitting}
                            className="w-full text-zinc-400 hover:text-zinc-200 font-medium py-2 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <FaArrowLeft size={13} />
                            <span>Use a different email</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const isRegistering = submitting && activeAction === 'register';

    return (
        <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6 relative overflow-hidden font-sans">

            {/* Background Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-125 h-125 bg-blue-500/10 rounded-full blur-[100px] -z-10 opacity-40 pointer-events-none"></div>

            <div className="w-full max-w-md bg-zinc-900/50 border border-zinc-800 rounded-2xl p-8 backdrop-blur-xl shadow-2xl animate-fade-in-up">

                {/* Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-12 h-12 bg-zinc-800/50 rounded-xl mb-4 border border-zinc-700">
                        <FaBolt className="text-blue-500 text-xl" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">Create Account</h2>
                    <p className="text-zinc-400 text-sm mt-2">Get started with StreamConnect today</p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">

                    {/* Name Fields (Row) */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">First Name</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <FaUser className="text-zinc-500 group-focus-within:text-blue-500 transition-colors text-xs" />
                                </div>
                                <input
                                    type="text"
                                    name="firstName"
                                    value={formData.firstName}
                                    onChange={handleChange}
                                    className="w-full bg-zinc-950/50 border border-zinc-800 text-white pl-10 pr-4 py-3 rounded-xl outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-all placeholder-zinc-600"
                                    placeholder="John"
                                    required
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Last Name</label>
                            <input
                                type="text"
                                name="lastName"
                                value={formData.lastName}
                                onChange={handleChange}
                                className="w-full bg-zinc-950/50 border border-zinc-800 text-white px-4 py-3 rounded-xl outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-all placeholder-zinc-600"
                                placeholder="Doe"
                            />
                        </div>
                    </div>

                    {/* Email Input */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Email Address</label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <FaEnvelope className="text-zinc-500 group-focus-within:text-blue-500 transition-colors" />
                            </div>
                            <input
                                type="email"
                                name="emailId"
                                value={formData.emailId}
                                onChange={handleChange}
                                className="w-full bg-zinc-950/50 border border-zinc-800 text-white pl-11 pr-4 py-3 rounded-xl outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-all placeholder-zinc-600"
                                placeholder="you@example.com"
                                required
                            />
                        </div>
                    </div>

                    {/* Password Input */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Password</label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <FaLock className="text-zinc-500 group-focus-within:text-blue-500 transition-colors" />
                            </div>
                            <input
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                className="w-full bg-zinc-950/50 border border-zinc-800 text-white pl-11 pr-4 py-3 rounded-xl outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-all placeholder-zinc-600"
                                placeholder="Password"
                                required
                            />
                        </div>
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-3.5 rounded-xl transition-all shadow-lg shadow-blue-900/20 hover:shadow-blue-900/40 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-4"
                    >
                        {isRegistering ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            <>
                                <span>Create Account</span>
                                <FaArrowRight size={14} />
                            </>
                        )}
                    </button>
                </form>

                {/* Footer */}
                <div className="mt-8 text-center">
                    <p className="text-zinc-500 text-sm">
                        Already have an account?{' '}
                        <Link to="/login" className="text-blue-400 hover:text-blue-300 font-medium transition-colors hover:underline">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Signup;
