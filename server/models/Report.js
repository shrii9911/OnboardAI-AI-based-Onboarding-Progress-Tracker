const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['onboarding_summary', 'department_report', 'employee_progress', 'ml_insights', 'compliance_report'],
    required: true
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  filters: {
    dateRange: {
      startDate: Date,
      endDate: Date
    },
    departments: [String],
    status: [String],
    employees: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  },
  data: {
    summary: {
      totalEmployees: Number,
      completedSteps: Number,
      pendingSteps: Number,
      overdueSteps: Number,
      averageCompletionTime: Number
    },
    insights: [{
      type: String,
      description: String,
      severity: String,
      recommendation: String
    }],
    charts: [{
      type: String,
      title: String,
      data: mongoose.Schema.Types.Mixed
    }],
    detailedData: mongoose.Schema.Types.Mixed
  },
  filePath: String,
  isGenerated: {
    type: Boolean,
    default: false
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
  }
}, {
  timestamps: true
});

// Index for cleanup
reportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Report', reportSchema);
