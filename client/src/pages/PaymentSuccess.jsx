import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { checkAuth } from '../store/authSlice';
import axiosClient from '../utils/axiosClient';
import toast from 'react-hot-toast';

export default function PaymentSuccess() {
  const [status, setStatus] = useState('checking');
  const [retrying, setRetrying] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const MAX_ATTEMPTS = 15; // 15 attempts × 2 seconds = 30 seconds
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const confirmedRef = useRef(false);
  const attemptsRef = useRef(0);

  useEffect(() => {
    checkBillingStatus();

    // Poll status every 2 seconds for up to 30 seconds (Fix #10)
    const intervalId = setInterval(checkBillingStatus, 2000);
    const timeoutId = setTimeout(() => {
      clearInterval(intervalId);
      if (!confirmedRef.current) {
        setStatus('timeout');
      }
    }, 30000);

    return () => {
      clearInterval(intervalId);
      clearTimeout(timeoutId);
    };
  }, []);

  const checkBillingStatus = async () => {
    // Prevent duplicate confirmations from polling
    if (confirmedRef.current) return;

    attemptsRef.current++;
    setAttempts(attemptsRef.current);

    // Check if max attempts reached
    if (attemptsRef.current > MAX_ATTEMPTS) {
      setStatus('timeout');
      return;
    }

    try {
      const response = await axiosClient.get('/billing/status');

      if (response.data.isPaid) {
        confirmedRef.current = true;
        setStatus('success');
        toast.success('Payment confirmed! Welcome to Premium.');

        // Refresh Redux user state with updated billing data, then navigate
        await dispatch(checkAuth());
        navigate('/dashboard', { replace: true });
      } else {
        setStatus('waiting');
      }
    } catch (error) {
      console.error('Error checking billing status:', error);
      setStatus('error');
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    await checkBillingStatus();
    setRetrying(false);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-zinc-900 rounded-lg shadow-xl p-8 border border-zinc-800 text-center">
          {status === 'checking' && (
            <>
              <div className="animate-spin mb-6 flex justify-center">
                <div className="w-12 h-12 border-4 border-zinc-700 border-t-blue-500 rounded-full"></div>
              </div>
              <h2 className="text-2xl font-bold mb-2">Processing Payment</h2>
              <p className="text-zinc-400">Please wait while we confirm your payment...</p>
            </>
          )}

          {status === 'waiting' && (
            <>
              <div className="animate-spin mb-6 flex justify-center">
                <div className="w-12 h-12 border-4 border-zinc-700 border-t-blue-500 rounded-full"></div>
              </div>
              <h2 className="text-2xl font-bold mb-2">Confirming Payment</h2>
              <p className="text-zinc-400 mb-6">
                We're confirming your payment. This usually takes a few seconds...
              </p>
              <p className="text-xs text-zinc-500 mb-6">Attempt {attempts} of {MAX_ATTEMPTS}</p>
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-600 text-white font-semibold py-2 px-4 rounded-lg transition duration-200"
              >
                {retrying ? 'Checking...' : 'Check Status'}
              </button>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="mb-6 text-5xl">✓</div>
              <h2 className="text-2xl font-bold mb-2">Payment Confirmed!</h2>
              <p className="text-zinc-400 mb-6">
                Welcome to Premium! You now have access to all recruiting features.
              </p>
              <p className="text-sm text-zinc-500">Redirecting to dashboard...</p>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="mb-6 text-5xl">⚠️</div>
              <h2 className="text-2xl font-bold mb-2">Unable to Verify Payment</h2>
              <p className="text-zinc-400 mb-6">
                We're having trouble confirming your payment. Please try again or contact support.
              </p>
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-600 text-white font-semibold py-2 px-4 rounded-lg transition duration-200 mb-3"
              >
                {retrying ? 'Checking...' : 'Retry'}
              </button>
              <button
                onClick={() => navigate('/billing')}
                className="w-full text-zinc-400 hover:text-zinc-200 py-2 px-4 rounded-lg transition duration-200"
              >
                Back to Billing
              </button>
            </>
          )}

          {status === 'timeout' && (
            <>
              <div className="mb-6 text-5xl">⏱️</div>
              <h2 className="text-2xl font-bold mb-2">Payment Verification Timeout</h2>
              <p className="text-zinc-400 mb-6">
                We've been verifying your payment for longer than expected. Your payment may still be processing.
              </p>
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-600 text-white font-semibold py-2 px-4 rounded-lg transition duration-200 mb-3"
              >
                {retrying ? 'Checking...' : 'Check Again'}
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-semibold py-2 px-4 rounded-lg transition duration-200 mb-3"
              >
                Go to Dashboard
              </button>
              <p className="text-xs text-zinc-500">
                If payment succeeded, you'll have access. Contact support if you have questions.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
