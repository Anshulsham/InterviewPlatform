import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { checkAuth } from './store/authSlice';
import { SocketProvider } from './context/SocketContext';
import { Toaster } from 'react-hot-toast';

// Pages
import Home from './pages/Home'; // We'll rename this to Dashboard later or keep it as the dashboard
import Landing from './pages/Landing';
import CandidateProfile from './pages/CandidateProfile';
import Room from './pages/Room';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Billing from './pages/Billing';
import PaymentSuccess from './pages/PaymentSuccess';
import PaymentCancel from './pages/PaymentCancel';

// --- 1. THE GUARD COMPONENT (The Bouncer) ---
// Used for premium/paid-only routes (dashboard, candidates, etc.)
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Check if user is paid — redirect unpaid users to billing
  if (user && user.billing && !user.billing.isPaid) {
    return <Navigate to="/billing" replace />;
  }

  return children;
};

// --- 2. AUTH-ONLY ROUTE (No payment check) ---
// Used for billing/payment pages that require login but NOT payment
const AuthOnlyRoute = ({ children }) => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // If user is already paid, redirect them to dashboard (no need to see billing)
  if (user && user.billing && user.billing.isPaid) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// --- 3. PUBLIC ROUTE WRAPPER ---
const PublicRoute = ({ children }) => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  if (isAuthenticated) {
    // If authenticated but unpaid, send to billing instead of dashboard
    if (user && user.billing && !user.billing.isPaid) {
      return <Navigate to="/billing" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

function App() {
  const dispatch = useDispatch();
  // Get the global loading state
  const { loading } = useSelector((state) => state.auth);

  // Initial Auth Check on App Load
  useEffect(() => {
    dispatch(checkAuth());
  }, [dispatch]);

  // --- 4. GLOBAL LOADING CURTAIN (CRITICAL FIX) ---
  // This ensures NO PAGE (including Room) renders until we know who you are.
  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        {/* Apple-style Spinner or your custom loader */}
        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <SocketProvider>
      <Routes>

        {/* --- PUBLIC LANDING PAGE --- */}
        <Route 
          path="/" 
          element={
            <PublicRoute>
              <Landing />
            </PublicRoute>
          } 
        />

        {/* --- PUBLIC ROUTES --- */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicRoute>
              <Signup />
            </PublicRoute>
          }
        />

        {/* --- BILLING ROUTES (Auth required, NO payment check) --- */}
        <Route
          path="/billing"
          element={
            <AuthOnlyRoute>
              <Billing />
            </AuthOnlyRoute>
          }
        />
        <Route
          path="/payment-success"
          element={
            <AuthOnlyRoute>
              <PaymentSuccess />
            </AuthOnlyRoute>
          }
        />
        <Route
          path="/payment-cancel"
          element={
            <AuthOnlyRoute>
              <PaymentCancel />
            </AuthOnlyRoute>
          }
        />

        {/* --- PROTECTED ROUTES (Auth + Payment required) --- */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/candidate/:id"
          element={
            <ProtectedRoute>
              <CandidateProfile />
            </ProtectedRoute>
          }
        />

        {/* --- HYBRID ROUTE (The Room) --- */}
        {/* Because of the Global Loading Curtain above, 
            this route will NOW WAIT for checkAuth() to finish.
            
            - If Host: Redux 'user' will be populated -> Joins as Host.
            - If Guest: Redux 'user' will be null -> Joins as Guest.
            
            This fixes the "Refresh = Kick" bug perfectly.
        */}
        <Route path="/room/:roomId" element={<Room />} />

      </Routes>

      {/* Toast Notifications */}
      <Toaster position="top-center" toastOptions={{
        style: { background: '#333', color: '#fff' }
      }} />
    </SocketProvider>
  );
}

export default App; 