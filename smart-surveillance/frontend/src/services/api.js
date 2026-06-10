import axios from "axios";

// Dynamically resolve API URL, fallback to localhost:8000 in dev
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Send httpOnly cookies (JWT access token) with every request
  headers: {
    "Content-Type": "application/json",
  },
});

// Optional request interceptor (e.g. if we want to fallback to custom auth headers)
api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle session expiration (401 status)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn("Session expired or user not authenticated.");
      // We can trigger logout cleanup if necessary in the frontend
    }
    return Promise.reject(error);
  }
);

export default api;
