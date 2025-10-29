import axios from 'axios';
import config from '../config';

// Create axios instance with default config
const api = axios.create({
  baseURL: config.apiUrl,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout
});

// Add request interceptor to include auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Log errors in development mode
    if (process.env.NODE_ENV === 'development') {
      console.error('API Error:', error.response?.data || error.message);
    }

    // Handle session expiration
    if (error.response?.status === 401 && error.response?.data?.message !== 'Invalid credentials') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// API service methods
const apiService = {
  // Auth endpoints
  auth: {
    login: (credentials) => api.post('/auth/login', credentials),
    register: (userData) => api.post('/auth/register', userData),
    verifyEmail: (data) => api.post('/auth/verify-email', data),
    resendOTP: (data) => api.post('/auth/resend-otp', data),
    getProfile: () => api.get('/auth/me'),
    updateProfile: (data) => api.put('/auth/profile', data),
    updatePreferences: (preferences) => api.put('/auth/preferences', preferences),
    logout: () => api.post('/auth/logout'),
  },
  
  // Onboarding endpoints
  onboarding: {
    getDashboard: () => api.get('/onboarding/dashboard'),
    getSteps: () => api.get('/onboarding/steps'),
    getStep: (id) => api.get(`/onboarding/steps/${id}`),
    createStep: (data) => api.post('/onboarding/steps', data),
    updateStep: (id, data) => api.put(`/onboarding/steps/${id}`, data),
    deleteStep: (id) => api.delete(`/onboarding/steps/${id}`),
    updateProgress: (id, data) => api.put(`/onboarding/progress/${id}`, data),
  },
  
  // Admin endpoints
  admin: {
    getEmployees: () => api.get('/onboarding/admin/employees'),
    getEmployeeDetails: (id) => api.get(`/onboarding/admin/employees/${id}`),
  },
  
  // ML/Prediction endpoints
  ml: {
    getRiskAssessment: () => api.get('/ml/risk-assessment'),
    getPerformancePrediction: () => api.get('/ml/performance-prediction'),
    getRiskAlerts: () => api.get('/ml/risk-alerts'),
    getAnalytics: () => api.get('/ml/analytics'),
    getInsights: () => api.get('/ml/insights'),
    getUserPrediction: (userId) => api.get(`/ml/predictions/${userId || 'me'}`),
  },
  
  // Notification endpoints
  notifications: {
    getAll: () => api.get('/notifications'),
    markAsRead: (id) => api.put(`/notifications/${id}/read`),
  },
};

export default apiService;