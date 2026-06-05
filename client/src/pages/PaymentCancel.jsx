import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import axiosClient from '../utils/axiosClient';
import toast from 'react-hot-toast';

export default function PaymentCancel() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleTryAgain = async () => {
    try {
      setLoading(true);

      // Create a new checkout session and redirect
      const response = await axiosClient.post('/billing/create-checkout-session');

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
        <div className="bg-zinc-900 rounded-lg shadow-xl p-8 border border-zinc-800 text-center">
          <div className="mb-6 text-5xl">✕</div>

          <h2 className="text-2xl font-bold mb-2">Payment Canceled</h2>

          <p className="text-zinc-400 mb-8">
            No charges have been made to your account. Your payment was canceled or didn't go through.
          </p>

          {/* Action Buttons */}
          <button
            onClick={handleTryAgain}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-600 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg transition duration-200 mb-3"
          >
            {loading ? 'Processing...' : 'Try Again'}
          </button>

          <button
            onClick={() => navigate('/billing')}
            disabled={loading}
            className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-semibold py-3 px-4 rounded-lg transition duration-200 mb-3"
          >
            Return to Billing
          </button>

          {/* Info */}
          <p className="text-xs text-zinc-500 text-center mt-8">
            You can upgrade to Premium anytime from the billing page.
          </p>
        </div>
      </div>
    </div>
  );
}
