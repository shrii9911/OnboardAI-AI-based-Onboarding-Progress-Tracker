const express = require('express');
const Joi = require('joi');
const OnboardingStep = require('../models/OnboardingStep');
const OnboardingProgress = require('../models/OnboardingProgress');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Validation schemas
const onboardingStepSchema = Joi.object({
  title: Joi.string().required(),
  description: Joi.string().required(),
  category: Joi.string().valid('documentation', 'training', 'equipment', 'access', 'orientation', 'compliance').required(),
  priority: Joi.string().valid('low', 'medium', 'high', 'critical').default('medium'),
  estimatedDuration: Joi.number().positive().required(),
  dependencies: Joi.array().items(Joi.string()),
  assignee: Joi.string().required(),
  requiredDocuments: Joi.array().items(Joi.string()),
  completionCriteria: Joi.string().required(),
  department: Joi.string().required()
});

const progressUpdateSchema = Joi.object({
  status: Joi.string().valid('pending', 'in_progress', 'completed', 'overdue', 'cancelled'),
  completionPercentage: Joi.number().min(0).max(100),
  notes: Joi.string().allow(''),
  attachments: Joi.array().items(Joi.string())
});

// Get all onboarding steps
router.get('/steps', auth, async (req, res) => {
  try {
    const { department, category, isActive = true } = req.query;
    
    const filter = { isActive };
    if (department) filter.department = department;
    if (category) filter.category = category;

    const steps = await OnboardingStep.find(filter).populate('dependencies', 'title');
    
    res.json({ steps });
  } catch (error) {
    console.error('Get onboarding steps error:', error);
    res.status(500).json({ message: 'Failed to fetch onboarding steps' });
  }
});

// Create new onboarding step
router.post('/steps', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { error, value } = onboardingStepSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: error.details[0].message });
    }

    const step = new OnboardingStep(value);
    await step.save();

    res.status(201).json({ message: 'Onboarding step created successfully', step });
  } catch (error) {
    console.error('Create onboarding step error:', error);
    res.status(500).json({ message: 'Failed to create onboarding step' });
  }
});

// Update onboarding step
router.put('/steps/:id', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { error, value } = onboardingStepSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: error.details[0].message });
    }

    const step = await OnboardingStep.findByIdAndUpdate(
      req.params.id,
      value,
      { new: true, runValidators: true }
    );

    if (!step) {
      return res.status(404).json({ message: 'Onboarding step not found' });
    }

    res.json({ message: 'Onboarding step updated successfully', step });
  } catch (error) {
    console.error('Update onboarding step error:', error);
    res.status(500).json({ message: 'Failed to update onboarding step' });
  }
});

// Delete onboarding step
router.delete('/steps/:id', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const step = await OnboardingStep.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!step) {
      return res.status(404).json({ message: 'Onboarding step not found' });
    }

    res.json({ message: 'Onboarding step deactivated successfully' });
  } catch (error) {
    console.error('Delete onboarding step error:', error);
    res.status(500).json({ message: 'Failed to delete onboarding step' });
  }
});

// Assign onboarding steps to user
router.post('/assign', auth, requireRole('admin', 'hr', 'manager'), async (req, res) => {
  try {
    const { userId, stepIds, dueDates } = req.body;

    if (!userId || !stepIds || !Array.isArray(stepIds)) {
      return res.status(400).json({ message: 'Invalid assignment data' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const assignments = [];
    for (let i = 0; i < stepIds.length; i++) {
      const stepId = stepIds[i];
      const dueDate = dueDates && dueDates[i] ? new Date(dueDates[i]) : 
        new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // Default 7 days

      const progress = new OnboardingProgress({
        userId,
        onboardingStepId: stepId,
        dueDate,
        assignedBy: req.user._id
      });

      await progress.save();
      assignments.push(progress);
    }

    res.status(201).json({ 
      message: 'Onboarding steps assigned successfully',
      assignments: assignments.length
    });
  } catch (error) {
    console.error('Assign onboarding steps error:', error);
    res.status(500).json({ message: 'Failed to assign onboarding steps' });
  }
});

// Get user's onboarding progress
router.get('/progress/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user can view this progress
    if (req.user._id.toString() !== userId && 
        !['admin', 'hr', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const progress = await OnboardingProgress.find({ userId })
      .populate('onboardingStepId')
      .populate('assignedBy', 'firstName lastName')
      .sort({ dueDate: 1 });

    res.json({ progress });
  } catch (error) {
    console.error('Get onboarding progress error:', error);
    res.status(500).json({ message: 'Failed to fetch onboarding progress' });
  }
});

// Update onboarding progress
router.put('/progress/:id', auth, async (req, res) => {
  try {
    const { error, value } = progressUpdateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: error.details[0].message });
    }

    const progress = await OnboardingProgress.findById(req.params.id);
    if (!progress) {
      return res.status(404).json({ message: 'Progress record not found' });
    }

    // Check if user can update this progress
    if (req.user._id.toString() !== progress.userId.toString() && 
        !['admin', 'hr', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Update fields
    Object.assign(progress, value);

    // Set completion date if status is completed
    if (value.status === 'completed' && !progress.completedDate) {
      progress.completedDate = new Date();
      progress.completionPercentage = 100;
    }

    await progress.save();

    res.json({ message: 'Progress updated successfully', progress });
  } catch (error) {
    console.error('Update onboarding progress error:', error);
    res.status(500).json({ message: 'Failed to update progress' });
  }
});

// Get dashboard data
router.get('/dashboard', auth, async (req, res) => {
  try {
    const { userId, department, dateRange } = req.query;
    let filter = {};

    // Apply filters based on user role
    if (userId && ['admin', 'hr', 'manager'].includes(req.user.role)) {
      filter.userId = userId;
    } else if (req.user.role === 'employee') {
      filter.userId = req.user._id;
    }

    if (department && ['admin', 'hr'].includes(req.user.role)) {
      filter['onboardingStepId.department'] = department;
    }

    if (dateRange) {
      const { start, end } = JSON.parse(dateRange);
      filter.dueDate = {
        $gte: new Date(start),
        $lte: new Date(end)
      };
    }

    const progress = await OnboardingProgress.find(filter)
      .populate('onboardingStepId')
      .populate('userId', 'firstName lastName department position');

    // Calculate statistics
    const stats = {
      total: progress.length,
      completed: progress.filter(p => p.status === 'completed').length,
      inProgress: progress.filter(p => p.status === 'in_progress').length,
      pending: progress.filter(p => p.status === 'pending').length,
      overdue: progress.filter(p => p.status === 'overdue').length,
      averageCompletionTime: 0
    };

    // Calculate average completion time for completed tasks
    const completedTasks = progress.filter(p => p.status === 'completed' && p.completedDate);
    if (completedTasks.length > 0) {
      const totalTime = completedTasks.reduce((sum, task) => {
        const timeDiff = task.completedDate - task.createdAt;
        return sum + (timeDiff / (1000 * 60 * 60 * 24)); // Convert to days
      }, 0);
      stats.averageCompletionTime = Math.round(totalTime / completedTasks.length);
    }

    // Get upcoming deadlines
    const upcomingDeadlines = progress
      .filter(p => p.status !== 'completed' && p.dueDate > new Date())
      .sort((a, b) => a.dueDate - b.dueDate)
      .slice(0, 5);

    res.json({ 
      stats, 
      progress: progress.slice(0, 20), // Limit for performance
      upcomingDeadlines 
    });
  } catch (error) {
    console.error('Get dashboard data error:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard data' });
  }
});

// Get overdue tasks
router.get('/overdue', auth, async (req, res) => {
  try {
    const overdueTasks = await OnboardingProgress.find({
      status: 'overdue'
    })
      .populate('onboardingStepId')
      .populate('userId', 'firstName lastName email department')
      .sort({ dueDate: 1 });

    res.json({ overdueTasks });
  } catch (error) {
    console.error('Get overdue tasks error:', error);
    res.status(500).json({ message: 'Failed to fetch overdue tasks' });
  }
});

// Get department statistics
router.get('/department-stats', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const stats = await OnboardingProgress.aggregate([
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $unwind: '$user'
      },
      {
        $group: {
          _id: '$user.department',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          overdueTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'overdue'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          department: '$_id',
          totalTasks: 1,
          completedTasks: 1,
          overdueTasks: 1,
          completionRate: {
            $multiply: [
              { $divide: ['$completedTasks', '$totalTasks'] },
              100
            ]
          }
        }
      },
      { $sort: { completionRate: -1 } }
    ]);

    res.json({ departmentStats: stats });
  } catch (error) {
    console.error('Get department stats error:', error);
    res.status(500).json({ message: 'Failed to fetch department statistics' });
  }
});

module.exports = router;
