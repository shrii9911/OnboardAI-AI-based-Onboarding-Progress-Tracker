const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');
const OnboardingStep = require('./models/OnboardingStep');
const OnboardingProgress = require('./models/OnboardingProgress');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/onboardai');

async function seedDatabase() {
  try {
    console.log('🌱 Starting database seeding...');

    // Clear existing data
    await User.deleteMany({});
    await OnboardingStep.deleteMany({});
    await OnboardingProgress.deleteMany({});

    console.log('🗑️ Cleared existing data');

    // Create demo users
    const users = await User.create([
      {
        email: 'admin@onboardai.com',
        password: 'admin123',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        department: 'IT',
        position: 'System Administrator',
        startDate: new Date('2023-01-01'),
        isEmailVerified: true
      },
      {
        email: 'hr@onboardai.com',
        password: 'hr123456',
        firstName: 'Sarah',
        lastName: 'Johnson',
        role: 'hr',
        department: 'HR',
        position: 'HR Manager',
        startDate: new Date('2023-02-01'),
        isEmailVerified: true
      },
      {
        email: 'manager@onboardai.com',
        password: 'manager123',
        firstName: 'Mike',
        lastName: 'Chen',
        role: 'manager',
        department: 'Engineering',
        position: 'Engineering Manager',
        startDate: new Date('2023-03-01'),
        isEmailVerified: true
      },
      {
        email: 'employee@onboardai.com',
        password: 'employee123',
        firstName: 'Alex',
        lastName: 'Rodriguez',
        role: 'employee',
        department: 'Engineering',
        position: 'Software Developer',
        startDate: new Date('2023-10-01'),
        isEmailVerified: true
      }
    ]);

    console.log('👥 Created demo users');

    // Create onboarding steps
    const onboardingSteps = await OnboardingStep.create([
      {
        title: 'Complete HR Documentation',
        description: 'Fill out all required HR forms including tax documents, emergency contacts, and benefits enrollment.',
        category: 'documentation',
        priority: 'critical',
        estimatedDuration: 2,
        assignee: 'HR',
        department: 'All',
        completionCriteria: 'All forms completed and submitted'
      },
      {
        title: 'IT Equipment Setup',
        description: 'Receive and configure laptop, email account, and access to company systems.',
        category: 'equipment',
        priority: 'high',
        estimatedDuration: 4,
        assignee: 'IT',
        department: 'All',
        completionCriteria: 'Laptop configured and email access granted'
      },
      {
        title: 'Company Orientation',
        description: 'Attend company-wide orientation session covering culture, policies, and procedures.',
        category: 'orientation',
        priority: 'high',
        estimatedDuration: 8,
        assignee: 'HR',
        department: 'All',
        completionCriteria: 'Orientation session completed'
      },
      {
        title: 'Security Training',
        description: 'Complete cybersecurity awareness training and data protection modules.',
        category: 'training',
        priority: 'high',
        estimatedDuration: 4,
        assignee: 'IT',
        department: 'All',
        completionCriteria: 'Training modules completed with passing score'
      },
      {
        title: 'Department Introduction',
        description: 'Meet with department team members and learn about team structure and processes.',
        category: 'orientation',
        priority: 'medium',
        estimatedDuration: 2,
        assignee: 'Manager',
        department: 'Engineering',
        completionCriteria: 'Team meetings completed'
      },
      {
        title: 'Development Environment Setup',
        description: 'Configure development tools, repositories, and coding standards.',
        category: 'equipment',
        priority: 'medium',
        estimatedDuration: 6,
        assignee: 'IT',
        department: 'Engineering',
        completionCriteria: 'Development environment fully configured'
      }
    ]);

    console.log('📋 Created onboarding steps');

    // Create onboarding progress for the employee
    const employee = users.find(u => u.role === 'employee');
    const employeeProgress = [];

    for (let i = 0; i < onboardingSteps.length; i++) {
      const step = onboardingSteps[i];
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (i + 1) * 3); // 3 days between each task

      let status = 'pending';
      let completionPercentage = 0;
      let completedDate = null;

      // Simulate some completed tasks
      if (i < 2) {
        status = 'completed';
        completionPercentage = 100;
        completedDate = new Date(dueDate.getTime() - 86400000); // 1 day before due date
      } else if (i === 2) {
        status = 'in_progress';
        completionPercentage = 60;
      }

      const progress = new OnboardingProgress({
        userId: employee._id,
        onboardingStepId: step._id,
        status,
        dueDate,
        completedDate,
        completionPercentage,
        assignedBy: users.find(u => u.role === 'hr')._id,
        mlPredictions: {
          riskScore: Math.floor(Math.random() * 40) + 30, // 30-70 risk score
          predictedCompletionDate: new Date(dueDate.getTime() + (Math.random() * 2 - 1) * 86400000), // ±1 day
          delayProbability: Math.random() * 0.3, // 0-30% delay probability
          lastPredictionDate: new Date()
        }
      });

      employeeProgress.push(progress);
    }

    await OnboardingProgress.insertMany(employeeProgress);

    console.log('📊 Created onboarding progress');

    console.log('\n✅ Database seeding completed successfully!');
    console.log('\n📝 Demo Credentials:');
    console.log('   Admin: admin@onboardai.com / admin123');
    console.log('   HR: hr@onboardai.com / hr123');
    console.log('   Manager: manager@onboardai.com / manager123');
    console.log('   Employee: employee@onboardai.com / employee123');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
  } finally {
    mongoose.connection.close();
    console.log('\n🔌 Database connection closed');
  }
}

// Run the seeder
seedDatabase();
