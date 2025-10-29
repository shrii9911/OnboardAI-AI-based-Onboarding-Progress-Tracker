# OnboardAI - AI-Powered Employee Onboarding System

A comprehensive, modern web application for tracking new employee onboarding progress with AI-driven predictions, automated alerts, and intelligent task management.

![OnboardAI Dashboard](https://via.placeholder.com/800x400/3b82f6/ffffff?text=OnboardAI+Dashboard)

## 🚀 Features

### Core Functionality
- **Employee Onboarding Dashboard** - Real-time progress tracking with visual timelines
- **AI-Driven Predictions** - Machine learning algorithms predict task completion delays
- **Smart Alerts** - Automated notifications for overdue tasks and risk factors
- **Secure Authentication** - OTP-based email verification system
- **Role-Based Access Control** - Different views for Admin, HR, Manager, and Employee roles

### Advanced Features
- **Dark/Light Theme Toggle** - Modern UI with theme switching capability
- **PDF Report Generation** - Export comprehensive onboarding reports
- **Slack/Email Integration** - Automated notifications (mocked for demo)
- **Responsive Design** - Mobile-first approach with modern UX
- **Real-time Updates** - Live progress tracking and status updates

### ML & Analytics
- **Risk Assessment** - AI-powered risk scoring for onboarding tasks
- **Completion Prediction** - Machine learning models predict task completion dates
- **Department Analytics** - Performance metrics and insights by department
- **Trend Analysis** - Historical data analysis and pattern recognition

## 🛠️ Tech Stack

### Backend
- **Node.js** with Express.js
- **MongoDB** with Mongoose ODM
- **JWT** for authentication
- **Nodemailer** for email notifications
- **Puppeteer** for PDF generation
- **Socket.io** for real-time updates

### Frontend
- **React 18** with functional components and hooks
- **React Router** for navigation
- **Tailwind CSS** for styling
- **Lucide React** for icons
- **Axios** for API calls
- **React Hot Toast** for notifications

### AI/ML Components
- **Custom ML Algorithm** for risk prediction
- **Statistical Analysis** for completion time estimation
- **Pattern Recognition** for delay prediction

## 📋 Setup Instructions

### Prerequisites
- Node.js (v14+)
- MongoDB (local or Atlas)
- npm or yarn

### Backend Setup
1. Navigate to the server directory:
   ```
   cd server
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Create a `.env` file with the following variables:
   ```
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/onboarding-ai
   JWT_SECRET=your_jwt_secret_key
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   ```

4. Start the server:
   ```
   npm start
   ```

### Frontend Setup
1. Navigate to the client directory:
   ```
   cd client
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Create a `.env` file with:
   ```
   REACT_APP_API_URL=http://localhost:5000
   ```

4. Start the development server:
   ```
   npm start
   ```

## 🚀 Deployment

### Backend Deployment
1. Ensure MongoDB connection string is set for production
2. Set NODE_ENV=production
3. Deploy to your preferred hosting service (Heroku, AWS, etc.)

### Frontend Deployment
1. Build the production bundle:
   ```
   npm run build
   ```

2. Deploy the contents of the `build` folder to a static hosting service

## 📦 Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- Git

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/onboard-ai.git
cd onboard-ai
```

### 2. Install Dependencies
```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd client
npm install
cd ..
```

### 3. Environment Configuration
Create a `.env` file in the root directory:
```env
# Database Configuration
MONGODB_URI=mongodb://localhost:27017/onboardai

# JWT Secret
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Email Configuration (Gmail)
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-specific-password

# Client URL (for CORS)
CLIENT_URL=http://localhost:3000

# Server Configuration
PORT=5000
NODE_ENV=development

# Optional: Slack Webhook URL for notifications
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
```

### 4. Start the Application
```bash
# Start backend server (from root directory)
npm run dev

# Start frontend development server (in new terminal)
npm run client
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 🎯 Usage

### Demo Credentials
For testing purposes, you can use these demo accounts:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@onboardai.com | admin123 |
| HR | hr@onboardai.com | hr123 |
| Manager | manager@onboardai.com | manager123 |
| Employee | employee@onboardai.com | employee123 |

### Key Workflows

#### 1. Employee Registration
- Navigate to `/register`
- Complete the two-step registration process
- Verify email with OTP code
- Access personalized dashboard

#### 2. Onboarding Management
- **HR/Admin**: Create and assign onboarding steps
- **Managers**: Monitor team progress and assign tasks
- **Employees**: Track personal progress and complete tasks

#### 3. AI Predictions
- View risk scores for upcoming tasks
- Get completion date predictions
- Receive automated alerts for high-risk items

#### 4. Report Generation
- Generate comprehensive PDF reports
- Export department performance metrics
- Download ML insights and analytics

## 📊 Database Schema

### Users Collection
```javascript
{
  email: String (unique),
  password: String (hashed),
  firstName: String,
  lastName: String,
  role: ['admin', 'hr', 'manager', 'employee'],
  department: String,
  position: String,
  startDate: Date,
  preferences: {
    theme: ['light', 'dark'],
    notifications: {
      email: Boolean,
      slack: Boolean
    }
  }
}
```

### OnboardingSteps Collection
```javascript
{
  title: String,
  description: String,
  category: String,
  priority: ['low', 'medium', 'high', 'critical'],
  estimatedDuration: Number,
  dependencies: [ObjectId],
  assignee: String,
  department: String
}
```

### OnboardingProgress Collection
```javascript
{
  userId: ObjectId,
  onboardingStepId: ObjectId,
  status: ['pending', 'in_progress', 'completed', 'overdue'],
  dueDate: Date,
  completedDate: Date,
  completionPercentage: Number,
  mlPredictions: {
    riskScore: Number,
    predictedCompletionDate: Date,
    delayProbability: Number
  }
}
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/verify-email` - Email verification with OTP
- `GET /api/auth/me` - Get current user info

### Onboarding Management
- `GET /api/onboarding/steps` - Get onboarding steps
- `POST /api/onboarding/steps` - Create new step
- `GET /api/onboarding/progress/:userId` - Get user progress
- `PUT /api/onboarding/progress/:id` - Update progress
- `GET /api/onboarding/dashboard` - Get dashboard data

### ML & Analytics
- `GET /api/ml/predictions/:userId` - Get AI predictions
- `GET /api/ml/risk-alerts` - Get high-risk tasks
- `POST /api/ml/generate-predictions` - Generate predictions for all users

### Reports
- `POST /api/reports/onboarding-summary` - Generate summary report
- `POST /api/reports/pdf/:reportId` - Generate PDF report
- `GET /api/reports/history` - Get report history

### Notifications
- `POST /api/notifications/send-overdue-alerts` - Send overdue alerts
- `POST /api/notifications/send-risk-alerts` - Send risk alerts
- `PUT /api/notifications/preferences` - Update notification preferences

## 🎨 UI/UX Features

### Design System
- **Modern Interface** - Clean, professional design with intuitive navigation
- **Responsive Layout** - Mobile-first design that works on all devices
- **Dark/Light Themes** - User preference with system detection
- **Accessibility** - WCAG compliant with keyboard navigation support

### Interactive Elements
- **Real-time Updates** - Live progress bars and status indicators
- **Smart Notifications** - Context-aware alerts and reminders
- **Data Visualization** - Charts and graphs for analytics
- **Drag & Drop** - Intuitive task management interface

## 🔒 Security Features

- **JWT Authentication** - Secure token-based authentication
- **Password Hashing** - bcrypt with salt rounds
- **Rate Limiting** - Protection against brute force attacks
- **CORS Configuration** - Secure cross-origin requests
- **Input Validation** - Joi schema validation for all inputs
- **Helmet.js** - Security headers and protection

## 🚀 Deployment

### Production Build
```bash
# Build frontend for production
npm run build

# Start production server
npm start
```

### Environment Variables for Production
```env
NODE_ENV=production
MONGODB_URI=your-production-mongodb-uri
JWT_SECRET=your-production-jwt-secret
EMAIL_USER=your-production-email
EMAIL_PASS=your-production-email-password
CLIENT_URL=https://your-domain.com
```

### Docker Deployment (Optional)
```dockerfile
# Dockerfile example
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN cd client && npm install && npm run build
EXPOSE 5000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **React Team** - For the amazing React framework
- **Tailwind CSS** - For the utility-first CSS framework
- **MongoDB** - For the flexible database solution
- **Express.js** - For the robust Node.js framework

## 📞 Support

For support, email support@onboardai.com or join our Slack channel.

## 🔮 Future Enhancements

- **Advanced ML Models** - Deep learning integration for better predictions
- **Mobile App** - React Native mobile application
- **Integration APIs** - Connect with HR systems (Workday, BambooHR)
- **Advanced Analytics** - Business intelligence dashboard
- **Multi-language Support** - Internationalization
- **Video Onboarding** - Interactive video training modules

---

**OnboardAI** - Transforming employee onboarding with the power of AI and modern web technologies.
