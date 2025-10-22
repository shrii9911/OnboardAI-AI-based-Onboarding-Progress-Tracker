const mongoose = require('mongoose');

const onboardingStepSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['documentation', 'training', 'equipment', 'access', 'orientation', 'compliance'],
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  estimatedDuration: {
    type: Number, // in hours
    required: true
  },
  dependencies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'OnboardingStep'
  }],
  assignee: {
    type: String, // role or department
    required: true
  },
  requiredDocuments: [String],
  completionCriteria: {
    type: String,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  department: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('OnboardingStep', onboardingStepSchema);
