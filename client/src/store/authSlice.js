import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosClient from '../utils/axiosClient';
import toast from 'react-hot-toast';

export const registerUser = createAsyncThunk('auth/register', async (userData, { rejectWithValue }) => {
    try {
        const { data } = await axiosClient.post('/auth/register', userData);
        toast.success(data.message || "Verification code sent to your email");
        return data;
    } catch (error) {
        const message = error.response?.data?.message || "Registration failed";
        toast.error(message);
        return rejectWithValue(message);
    }
});

export const verifySignupOtp = createAsyncThunk('auth/verifySignupOtp', async (payload, { rejectWithValue }) => {
    try {
        const { data } = await axiosClient.post('/auth/verify-signup-otp', payload);
        toast.success(data.message || "Email verified successfully");
        const user = data.user;

        // Ensure billing data exists (new users are always unpaid)
        if (!user.billing) {
            user.billing = {
                isPaid: false,
                plan: 'free',
                status: 'unpaid',
                paidUntil: null
            };
        }

        return user;
    } catch (error) {
        const message = error.response?.data?.message || "Verification failed";
        toast.error(message);
        return rejectWithValue(message);
    }
});

export const resendSignupOtp = createAsyncThunk('auth/resendSignupOtp', async (payload, { rejectWithValue }) => {
    try {
        const { data } = await axiosClient.post('/auth/resend-signup-otp', payload);
        toast.success(data.message || "A new verification code was sent");
        return data;
    } catch (error) {
        const message = error.response?.data?.message || "Could not resend verification code";
        toast.error(message);
        return rejectWithValue({
            message,
            resendAvailableIn: error.response?.data?.resendAvailableIn
        });
    }
});

export const loginUser = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
    try {
        const { data } = await axiosClient.post('/auth/login', credentials);
        toast.success("Welcome back!");
        const user = data.user;

        // Ensure billing data exists
        if (!user.billing) {
            try {
                const billingResponse = await axiosClient.get('/billing/status');
                user.billing = {
                    isPaid: billingResponse.data.isPaid,
                    plan: billingResponse.data.plan,
                    status: billingResponse.data.status,
                    paidUntil: billingResponse.data.paidUntil
                };
            } catch {
                user.billing = {
                    isPaid: false,
                    plan: 'free',
                    status: 'unpaid',
                    paidUntil: null
                };
            }
        }

        return user;
    } catch (error) {
        const message = error.response?.data?.message || "Login failed";
        toast.error(message);
        return rejectWithValue(message);
    }
});

export const logoutUser = createAsyncThunk('auth/logout', async () => {
    try {
        await axiosClient.post('/auth/logout');
        toast.success("Logged out successfully");
    } catch (error) {
        console.error("Logout error", error);
    }
});

export const checkAuth = createAsyncThunk('auth/check', async (_, { rejectWithValue }) => {
    try {
        const { data } = await axiosClient.get('/auth/check');
        const user = data.user;

        // Fetch billing status
        try {
            const billingResponse = await axiosClient.get('/billing/status');
            user.billing = {
                isPaid: billingResponse.data.isPaid,
                plan: billingResponse.data.plan,
                status: billingResponse.data.status,
                paidUntil: billingResponse.data.paidUntil
            };
        } catch (error) {
            // If billing endpoint fails, set default unpaid state
            user.billing = {
                isPaid: false,
                plan: 'free',
                status: 'unpaid',
                paidUntil: null
            };
        }

        return user;
    } catch {
        return rejectWithValue(null);
    }
});

const authSlice = createSlice({
    name: 'auth',
    initialState: {
        user: null,
        isAuthenticated: false,
        loading: true,
        submitting: false,
    },
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(registerUser.pending, (state) => {
                state.submitting = true;
            })
            .addCase(registerUser.fulfilled, (state) => {
                state.submitting = false;
            })
            .addCase(registerUser.rejected, (state) => {
                state.submitting = false;
            })
            .addCase(verifySignupOtp.pending, (state) => {
                state.submitting = true;
            })
            .addCase(verifySignupOtp.fulfilled, (state, action) => {
                state.user = action.payload;
                state.isAuthenticated = true;
                state.loading = false;
                state.submitting = false;
            })
            .addCase(verifySignupOtp.rejected, (state) => {
                state.submitting = false;
            })
            .addCase(resendSignupOtp.pending, (state) => {
                state.submitting = true;
            })
            .addCase(resendSignupOtp.fulfilled, (state) => {
                state.submitting = false;
            })
            .addCase(resendSignupOtp.rejected, (state) => {
                state.submitting = false;
            })
            .addCase(loginUser.pending, (state) => {
                state.submitting = true;
            })
            .addCase(loginUser.fulfilled, (state, action) => {
                state.user = action.payload;
                state.isAuthenticated = true;
                state.loading = false;
                state.submitting = false;
            })
            .addCase(loginUser.rejected, (state) => {
                state.submitting = false;
            })
            .addCase(logoutUser.fulfilled, (state) => {
                state.user = null;
                state.isAuthenticated = false;
            })
            .addCase(checkAuth.pending, (state) => {
                state.loading = true;
            })
            .addCase(checkAuth.fulfilled, (state, action) => {
                state.user = action.payload;
                state.isAuthenticated = true;
                state.loading = false;
            })
            .addCase(checkAuth.rejected, (state) => {
                state.user = null;
                state.isAuthenticated = false;
                state.loading = false;
            });
    }
});

export default authSlice.reducer;
