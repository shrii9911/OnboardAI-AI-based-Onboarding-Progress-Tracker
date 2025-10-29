const config = {
  apiUrl: process.env.NODE_ENV === 'production'
    ? process.env.REACT_APP_API_URL || 'https://onboardai-api.vercel.app/api'
    : 'http://localhost:5000/api',
  socketUrl: process.env.NODE_ENV === 'production'
    ? process.env.REACT_APP_SOCKET_URL || 'https://onboardai-api.vercel.app'
    : 'http://localhost:5000',
  // Added fallback ports in case default port is unavailable
  fallbackPorts: [3000, 3001, 8080, 8000],
  // Development mode credentials
  devCredentials: {
    admin: {
      email: 'admin@onboardai.com',
      password: 'Admin@OnboardAI2024!'
    },
    hr: {
      email: 'hr@onboardai.com',
      password: 'HR@OnboardAI2024!'
    },
    employee: {
      email: 'employee@onboardai.com',
      password: 'Emp@OnboardAI2024!'
    }
  }
};

export default config;