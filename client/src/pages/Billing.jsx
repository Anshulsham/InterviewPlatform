import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logoutUser } from '../store/authSlice';
import axiosClient from '../utils/axiosClient';
import toast from 'react-hot-toast';

export default function Billing() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleContinueToPayment = async () => {
    try {
      setLoading(true);

      // Call backend to create checkout session
      const response = await axiosClient.post('/billing/create-checkout-session');

      // Redirect to Stripe Checkout
      if (response.data.url) {
        window.location.href = response.data.url;
      }
    } catch (error) {
      console.error('Error creating checkout session:', error);
      toast.error(error.response?.data?.error || 'Failed to create checkout session');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-zinc-900 rounded-lg shadow-xl p-8 border border-zinc-800">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold mb-2">Premium Plan</h1>
            <p className="text-zinc-400">Unlock full recruiting capabilities</p>
          </div>

          {/* Pricing */}
          <div className="bg-zinc-800 rounded-lg p-6 mb-8 text-center">
            <div className="text-5xl font-bold mb-2">$29</div>
            <div className="text-zinc-400">/month</div>
          </div>

          {/* Features */}
          <ul className="space-y-3 mb-8">
            <li className="flex items-center text-zinc-300">
              <span className="text-blue-500 mr-3">✓</span>
              Schedule unlimited interviews
            </li>
            <li className="flex items-center text-zinc-300">
              <span className="text-blue-500 mr-3">✓</span>
              Manage candidate pipeline
            </li>
            <li className="flex items-center text-zinc-300">
              <span className="text-blue-500 mr-3">✓</span>
              Real-time code collaboration
            </li>
            <li className="flex items-center text-zinc-300">
              <span className="text-blue-500 mr-3">✓</span>
              Video interviews with screen share
            </li>
            <li className="flex items-center text-zinc-300">
              <span className="text-blue-500 mr-3">✓</span>
              Detailed feedback & assessments
            </li>
          </ul>

          {/* CTA Button */}
          <button
            onClick={handleContinueToPayment}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-600 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg transition duration-200 mb-4"
          >
            {loading ? 'Processing...' : 'Continue to Payment'}
          </button>

          {/* Log Out Link */}
          <button
            onClick={() => { dispatch(logoutUser()); navigate('/login'); }}
            disabled={loading}
            className="w-full text-zinc-400 hover:text-zinc-200 py-2 px-4 rounded-lg transition duration-200"
          >
            Log Out
          </button>

          {/* Info */}
          <p className="text-xs text-zinc-500 text-center mt-6">
            Secure payment powered by Stripe. Cancel anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
