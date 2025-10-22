const express = require('express');
const OnboardingProgress = require('../models/OnboardingProgress');
const OnboardingStep = require('../models/OnboardingStep');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Simple ML-like prediction algorithm
class OnboardingPredictor {
  constructor() {
    this.weights = {
      historicalDelay: 0.3,
      taskComplexity: 0.25,
      userExperience: 0.2,
      departmentEfficiency: 0.15,
      seasonalFactor: 0.1
    };
  }

  // Calculate risk score based on various factors
  calculateRiskScore(progress, historicalData, userData) {
    let riskScore = 0;

    // Factor 1: Historical delay patterns
    const historicalDelayRate = historicalData.delayRate || 0.2;
    riskScore += historicalDelayRate * this.weights.historicalDelay;

    // Factor 2: Task complexity (based on estimated duration and dependencies)
    const taskComplexity = Math.min(progress.estimatedDuration / 40, 1); // Normalize to 0-1
    riskScore += taskComplexity * this.weights.taskComplexity;

    // Factor 3: User experience level (new employees are higher risk)
    const daysSinceStart = Math.floor((new Date() - userData.startDate) / (1000 * 60 * 60 * 24));
    const experienceFactor = Math.max(0, 1 - (daysSinceStart / 90)); // 90 days to full experience
    riskScore += experienceFactor * this.weights.userExperience;

    // Factor 4: Department efficiency (mock data)
    const departmentEfficiency = this.getDepartmentEfficiency(userData.department);
    riskScore += (1 - departmentEfficiency) * this.weights.departmentEfficiency;

    // Factor 5: Seasonal factor (mock)
    const seasonalFactor = this.getSeasonalFactor();
    riskScore += seasonalFactor * this.weights.seasonalFactor;

    return Math.min(100, Math.max(0, riskScore * 100));
  }

  // Predict completion date
  predictCompletionDate(progress, riskScore) {
    const baseDuration = progress.estimatedDuration || 8; // hours
    const riskMultiplier = 1 + (riskScore / 100) * 0.5; // Up to 50% delay
    const predictedHours = baseDuration * riskMultiplier;
    
    return new Date(Date.now() + (predictedHours * 60 * 60 * 1000));
  }

  // Get department efficiency (mock data)
  getDepartmentEfficiency(department) {
    const efficiencyMap = {
      'IT': 0.9,
      'HR': 0.85,
      'Finance': 0.8,
      'Operations': 0.75,
      'Sales': 0.7,
      'Marketing': 0.8,
      'Engineering': 0.85,
      'Customer Service': 0.7
    };
    return efficiencyMap[department] || 0.75;
  }

  // Get seasonal factor (mock)
  getSeasonalFactor() {
    const month = new Date().getMonth();
    // Holiday seasons tend to have more delays
    if (month === 11 || month === 0) return 0.3; // December/January
    if (month === 6 || month === 7) return 0.2; // Summer vacation
    return 0.1;
  }

  // Calculate delay probability
  calculateDelayProbability(riskScore) {
    // Convert risk score to probability (0-1)
    return Math.min(1, riskScore / 80); // 80% risk score = 100% delay probability
  }
}

const predictor = new OnboardingPredictor();

// Get ML predictions for user's onboarding progress
router.get('/predictions/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check access permissions
    if (req.user._id.toString() !== userId && 
        !['admin', 'hr', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const progress = await OnboardingProgress.find({ 
      userId, 
      status: { $in: ['pending', 'in_progress'] }
    }).populate('onboardingStepId');

    // Get historical data for similar tasks
    const historicalData = await getHistoricalData(user.department);

    const predictions = [];

    for (const prog of progress) {
      const step = prog.onboardingStepId;
      if (!step) continue;

      const riskScore = predictor.calculateRiskScore(step, historicalData, user);
      const predictedCompletionDate = predictor.predictCompletionDate(step, riskScore);
      const delayProbability = predictor.calculateDelayProbability(riskScore);

      // Update ML predictions in database
      prog.mlPredictions = {
        predictedCompletionDate,
        riskScore,
        delayProbability,
        lastPredictionDate: new Date()
      };

      await prog.save();

      predictions.push({
        progressId: prog._id,
        stepTitle: step.title,
        currentStatus: prog.status,
        dueDate: prog.dueDate,
        predictedCompletionDate,
        riskScore: Math.round(riskScore),
        delayProbability: Math.round(delayProbability * 100),
        isAtRisk: riskScore > 70,
        recommendations: generateRecommendations(riskScore, delayProbability, prog)
      });
    }

    res.json({ predictions });
  } catch (error) {
    console.error('Get ML predictions error:', error);
    res.status(500).json({ message: 'Failed to generate predictions' });
  }
});

// Get risk alerts for all users
router.get('/risk-alerts', auth, requireRole('admin', 'hr', 'manager'), async (req, res) => {
  try {
    const highRiskTasks = await OnboardingProgress.find({
      'mlPredictions.riskScore': { $gte: 70 },
      status: { $in: ['pending', 'in_progress'] }
    })
      .populate('onboardingStepId', 'title category priority')
      .populate('userId', 'firstName lastName email department')
      .sort({ 'mlPredictions.riskScore': -1 });

    const alerts = highRiskTasks.map(task => ({
      id: task._id,
      user: {
        name: `${task.userId.firstName} ${task.userId.lastName}`,
        email: task.userId.email,
        department: task.userId.department
      },
      task: {
        title: task.onboardingStepId.title,
        category: task.onboardingStepId.category,
        priority: task.onboardingStepId.priority
      },
      riskScore: task.mlPredictions.riskScore,
      delayProbability: Math.round(task.mlPredictions.delayProbability * 100),
      dueDate: task.dueDate,
      predictedCompletionDate: task.mlPredictions.predictedCompletionDate,
      severity: task.mlPredictions.riskScore > 90 ? 'critical' : 
                task.mlPredictions.riskScore > 80 ? 'high' : 'medium',
      recommendations: generateRecommendations(
        task.mlPredictions.riskScore,
        task.mlPredictions.delayProbability,
        task
      )
    }));

    res.json({ alerts });
  } catch (error) {
    console.error('Get risk alerts error:', error);
    res.status(500).json({ message: 'Failed to fetch risk alerts' });
  }
});

// Generate predictions for all active progress items
router.post('/generate-predictions', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const activeProgress = await OnboardingProgress.find({
      status: { $in: ['pending', 'in_progress'] }
    }).populate('onboardingStepId').populate('userId');

    let updatedCount = 0;

    for (const progress of activeProgress) {
      const step = progress.onboardingStepId;
      const user = progress.userId;
      
      if (!step || !user) continue;

      const historicalData = await getHistoricalData(user.department);
      const riskScore = predictor.calculateRiskScore(step, historicalData, user);
      const predictedCompletionDate = predictor.predictCompletionDate(step, riskScore);
      const delayProbability = predictor.calculateDelayProbability(riskScore);

      progress.mlPredictions = {
        predictedCompletionDate,
        riskScore,
        delayProbability,
        lastPredictionDate: new Date()
      };

      await progress.save();
      updatedCount++;
    }

    res.json({ 
      message: `Predictions generated for ${updatedCount} progress items`,
      updatedCount 
    });
  } catch (error) {
    console.error('Generate predictions error:', error);
    res.status(500).json({ message: 'Failed to generate predictions' });
  }
});

// Get analytics data
router.get('/analytics', auth, requireRole('admin', 'hr', 'manager'), async (req, res) => {
  try {
    const { department, timeRange = '30' } = req.query;
    
    // Get overall statistics
    const stats = await OnboardingProgress.aggregate([
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          inProgressTasks: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          pendingTasks: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          overdueTasks: { $sum: { $cond: [{ $eq: ['$status', 'overdue'] }, 1, 0] } }
        }
      },
      {
        $project: {
          _id: 0,
          totalTasks: 1,
          completedTasks: 1,
          inProgressTasks: 1,
          pendingTasks: 1,
          overdueTasks: 1,
          completionRate: { 
            $multiply: [
              { $divide: ['$completedTasks', { $max: ['$totalTasks', 1] }] }, 
              100
            ] 
          }
        }
      }
    ]);

    // Get weekly completion trend
    const weeklyTrend = await OnboardingProgress.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          total: { $sum: 1 }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    // Get department performance
    const departmentPerformance = await OnboardingProgress.aggregate([
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: '$user' },
      {
        $group: {
          _id: '$user.department',
          totalTasks: { $sum: 1 },
          completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }
        }
      },
      {
        $project: {
          department: '$_id',
          totalTasks: 1,
          completedTasks: 1,
          completionRate: { 
            $multiply: [
              { $divide: ['$completedTasks', { $max: ['$totalTasks', 1] }] }, 
              100
            ] 
          }
        }
      },
      { $sort: { completionRate: -1 } }
    ]);

    res.json({
      stats: stats[0] || {
        totalTasks: 0,
        completedTasks: 0,
        inProgressTasks: 0,
        pendingTasks: 0,
        overdueTasks: 0,
        completionRate: 0
      },
      weeklyTrend,
      departmentPerformance
    });
  } catch (error) {
    console.error('Get analytics data error:', error);
    res.status(500).json({ message: 'Failed to fetch analytics data' });
  }
});

// Get ML insights and trends
router.get('/insights', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { department, timeRange = '30' } = req.query;
    
    const filter = {};
    if (department) {
      filter['userId.department'] = department;
    }

    // Get completion trends
    const completionTrends = await OnboardingProgress.aggregate([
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
        $match: {
          ...filter,
          createdAt: {
            $gte: new Date(Date.now() - parseInt(timeRange) * 24 * 60 * 60 * 1000)
          }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.date',
          statuses: {
            $push: {
              status: '$_id.status',
              count: '$count'
            }
          }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    // Get risk distribution
    const riskDistribution = await OnboardingProgress.aggregate([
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
        $match: {
          ...filter,
          'mlPredictions.riskScore': { $exists: true }
        }
      },
      {
        $bucket: {
          groupBy: '$mlPredictions.riskScore',
          boundaries: [0, 30, 50, 70, 90, 100],
          default: 'Other',
          output: {
            count: { $sum: 1 },
            avgRiskScore: { $avg: '$mlPredictions.riskScore' }
          }
        }
      }
    ]);

    // Get department efficiency
    const departmentEfficiency = await OnboardingProgress.aggregate([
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
          avgRiskScore: { $avg: '$mlPredictions.riskScore' }
        }
      },
      {
        $project: {
          department: '$_id',
          completionRate: {
            $multiply: [{ $divide: ['$completedTasks', '$totalTasks'] }, 100]
          },
          avgRiskScore: { $round: ['$avgRiskScore', 2] }
        }
      },
      { $sort: { completionRate: -1 } }
    ]);

    res.json({
      completionTrends,
      riskDistribution,
      departmentEfficiency,
      insights: generateInsights(completionTrends, riskDistribution, departmentEfficiency)
    });
  } catch (error) {
    console.error('Get ML insights error:', error);
    res.status(500).json({ message: 'Failed to fetch ML insights' });
  }
});

// Helper functions
async function getHistoricalData(department) {
  // Mock historical data - in real implementation, this would query actual historical data
  const delayRates = {
    'IT': 0.15,
    'HR': 0.25,
    'Finance': 0.20,
    'Operations': 0.30,
    'Sales': 0.35,
    'Marketing': 0.25,
    'Engineering': 0.18,
    'Customer Service': 0.28
  };

  return {
    delayRate: delayRates[department] || 0.25,
    averageCompletionTime: 5.2, // days
    totalTasks: 150
  };
}

function generateRecommendations(riskScore, delayProbability, progress) {
  const recommendations = [];

  if (riskScore > 80) {
    recommendations.push('High risk detected - consider additional support or extended timeline');
  }

  if (delayProbability > 0.7) {
    recommendations.push('Schedule check-in meeting to identify blockers');
  }

  if (progress.status === 'pending' && new Date() > progress.dueDate) {
    recommendations.push('Task is overdue - immediate attention required');
  }

  if (progress.completionPercentage === 0 && riskScore > 60) {
    recommendations.push('Provide additional training or resources');
  }

  return recommendations;
}

function generateInsights(trends, riskDistribution, departmentEfficiency) {
  const insights = [];

  // Analyze completion trends
  const recentTrends = trends.slice(-7); // Last 7 days
  const totalCompleted = recentTrends.reduce((sum, day) => {
    const completed = day.statuses.find(s => s.status === 'completed');
    return sum + (completed ? completed.count : 0);
  }, 0);

  if (totalCompleted > 50) {
    insights.push({
      type: 'positive',
      title: 'High Completion Rate',
      description: `Excellent progress with ${totalCompleted} tasks completed in the last week`
    });
  }

  // Analyze risk distribution
  const highRiskCount = riskDistribution.find(bucket => 
    bucket._id >= 70 && bucket._id < 90
  )?.count || 0;

  if (highRiskCount > 10) {
    insights.push({
      type: 'warning',
      title: 'High Risk Tasks Detected',
      description: `${highRiskCount} tasks are at high risk of delay`
    });
  }

  // Analyze department efficiency
  const bestDepartment = departmentEfficiency[0];
  const worstDepartment = departmentEfficiency[departmentEfficiency.length - 1];

  if (bestDepartment && worstDepartment) {
    insights.push({
      type: 'info',
      title: 'Department Performance Gap',
      description: `${bestDepartment.department} leads with ${bestDepartment.completionRate.toFixed(1)}% completion rate, while ${worstDepartment.department} needs improvement`
    });
  }

  return insights;
}

module.exports = router;
