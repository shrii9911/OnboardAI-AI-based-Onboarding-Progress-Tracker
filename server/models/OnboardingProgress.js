const mongoose = require('mongoose');

const onboardingProgressSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  onboardingStepId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'OnboardingStep',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'overdue', 'cancelled'],
    default: 'pending'
  },
  startDate: Date,
  dueDate: {
    type: Date,
    required: true
  },
  completedDate: Date,
  completionPercentage: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  notes: String,
  attachments: [String],
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  mlPredictions: {
    predictedCompletionDate: Date,
    riskScore: {
      type: Number,
      min: 0,
      max: 100
    },
    delayProbability: {
      type: Number,
      min: 0,
      max: 1
    },
    lastPredictionDate: Date
  },
  alerts: [{
    type: {
      type: String,
      enum: ['delay_warning', 'overdue', 'completion_reminder', 'dependency_issue']
    },
    message: String,
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    isRead: {
      type: Boolean,
      default: false
    }
  }]
}, {
  timestamps: true
});

// Index for efficient queries
onboardingProgressSchema.index({ userId: 1, status: 1 });
onboardingProgressSchema.index({ dueDate: 1, status: 1 });
onboardingProgressSchema.index({ 'mlPredictions.riskScore': -1 });

// Virtual for days remaining
onboardingProgressSchema.virtual('daysRemaining').get(function() {
  if (this.status === 'completed') return 0;
  const now = new Date();
  const diffTime = this.dueDate - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for is overdue
onboardingProgressSchema.virtual('isOverdue').get(function() {
  return this.status !== 'completed' && new Date() > this.dueDate;
});

// Update status based on dates and completion
onboardingProgressSchema.pre('save', function(next) {
  if (this.isOverdue && this.status !== 'completed') {
    this.status = 'overdue';
  }
  next();
});

module.exports = mongoose.model('OnboardingProgress', onboardingProgressSchema);
