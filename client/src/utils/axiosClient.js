import axios from "axios";

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const API_ORIGIN = rawApiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
export const API_BASE_URL = `${API_ORIGIN}/api`;

const axiosClient = axios.create({
    baseURL: API_BASE_URL, // Points to your Backend API routes
    withCredentials: true, // <--- CRITICAL: Sends the HttpOnly Cookie
    headers: {
        'Content-Type': 'application/json'
    }
});

// Optional: Add an interceptor to handle 401 (Session Expired) globally
axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            // We don't redirect here yet, we just let the UI handle it
        }
        return Promise.reject(error);
    }
);

export default axiosClient;
