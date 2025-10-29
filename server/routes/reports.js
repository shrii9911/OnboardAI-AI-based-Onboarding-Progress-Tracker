const express = require('express');
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs').promises;
const Report = require('../models/Report');
const OnboardingProgress = require('../models/OnboardingProgress');
const User = require('../models/User');
const OnboardingStep = require('../models/OnboardingStep');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// Generate onboarding summary report
router.post('/onboarding-summary', auth, authorize(['admin', 'hr', 'manager']), async (req, res) => {
  try {
    const { startDate, endDate, department } = req.body;

    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockSummary = {
        overview: {
          totalEmployees: 50,
          activeOnboarding: 15,
          completedOnboarding: 30,
          averageCompletionTime: 21 // days
        },
        departmentBreakdown: [
          {
            name: 'Engineering',
            totalEmployees: 20,
            activeOnboarding: 5,
            completedOnboarding: 12,
            averageCompletionTime: 19
          },
          {
            name: 'Marketing',
            totalEmployees: 15,
            activeOnboarding: 6,
            completedOnboarding: 8,
            averageCompletionTime: 23
          }
        ],
        recentCompletions: [
          {
            employeeName: 'John Doe',
            department: 'Engineering',
            completionDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            duration: 18
          },
          {
            employeeName: 'Jane Smith',
            department: 'Marketing',
            completionDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
            duration: 25
          }
        ]
      };
      return res.json(mockSummary);
    }

    const query = {};
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    if (department) {
      query['user.department'] = department;
    }

    const progress = await OnboardingProgress.aggregate([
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
        $match: query
      },
      {
        $group: {
          _id: '$user.department',
          totalEmployees: { $addToSet: '$userId' },
          activeOnboarding: {
            $sum: {
              $cond: [
                { $in: ['$status', ['pending', 'in_progress']] },
                1,
                0
              ]
            }
          },
          completedOnboarding: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          completionTimes: {
            $push: {
              $cond: [
                { $eq: ['$status', 'completed'] },
                {
                  $divide: [
                    { $subtract: ['$completedDate', '$createdAt'] },
                    1000 * 60 * 60 * 24 // Convert to days
                  ]
                },
                null
              ]
            }
          }
        }
      }
    ]);

    // Process department data
    const departmentBreakdown = progress.map(dept => {
      const completionTimes = dept.completionTimes.filter(time => time !== null);
      const averageCompletionTime = completionTimes.length > 0
        ? Math.round(completionTimes.reduce((a, b) => a + b, 0) / completionTimes.length)
        : 0;

      return {
        name: dept._id,
        totalEmployees: dept.totalEmployees.length,
        activeOnboarding: dept.activeOnboarding,
        completedOnboarding: dept.completedOnboarding,
        averageCompletionTime
      };
    });

    // Calculate overall statistics
    const overview = departmentBreakdown.reduce((acc, dept) => ({
      totalEmployees: acc.totalEmployees + dept.totalEmployees,
      activeOnboarding: acc.activeOnboarding + dept.activeOnboarding,
      completedOnboarding: acc.completedOnboarding + dept.completedOnboarding,
      totalCompletionTime: acc.totalCompletionTime + (dept.averageCompletionTime * dept.completedOnboarding),
      totalCompleted: acc.totalCompleted + dept.completedOnboarding
    }), {
      totalEmployees: 0,
      activeOnboarding: 0,
      completedOnboarding: 0,
      totalCompletionTime: 0,
      totalCompleted: 0
    });

    overview.averageCompletionTime = overview.totalCompleted > 0
      ? Math.round(overview.totalCompletionTime / overview.totalCompleted)
      : 0;

    // Get recent completions
    const recentCompletions = await OnboardingProgress.find({
      status: 'completed',
      completedDate: { $exists: true }
    })
      .populate('userId', 'firstName lastName department')
      .sort({ completedDate: -1 })
      .limit(10)
      .lean();

    const formattedRecentCompletions = recentCompletions.map(completion => ({
      employeeName: `${completion.userId.firstName} ${completion.userId.lastName}`,
      department: completion.userId.department,
      completionDate: completion.completedDate,
      duration: Math.round((completion.completedDate - completion.createdAt) / (1000 * 60 * 60 * 24))
    }));

    res.json({
      overview,
      departmentBreakdown,
      recentCompletions: formattedRecentCompletions
    });
  } catch (error) {
    console.error('Generate onboarding summary error:', error);
    res.status(500).json({ message: 'Failed to generate onboarding summary' });
  }
});

// Get employee progress report
router.post('/employee-progress', auth, authorize(['admin', 'hr', 'manager']), async (req, res) => {
  try {
    const { employeeId, startDate, endDate } = req.body;

    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockProgress = {
        employee: {
          name: 'John Doe',
          department: 'Engineering',
          startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        },
        progress: {
          completed: 8,
          inProgress: 3,
          pending: 2,
          overdue: 1,
          completionRate: 57
        },
        timeline: [
          {
            date: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
            event: 'Started IT Security Training',
            status: 'completed'
          },
          {
            date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
            event: 'Completed Company Introduction',
            status: 'completed'
          }
        ],
        performance: {
          averageCompletionTime: 2.5, // days
          onTimeCompletionRate: 85, // percentage
          criticalTasksCompleted: 3
        }
      };
      return res.json(mockProgress);
    }

    const query = { userId: employeeId };
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    const progress = await OnboardingProgress.find(query)
      .populate('onboardingStepId')
      .sort({ createdAt: 1 });

    // Calculate progress statistics
    const stats = {
      completed: progress.filter(p => p.status === 'completed').length,
      inProgress: progress.filter(p => p.status === 'in_progress').length,
      pending: progress.filter(p => p.status === 'pending').length,
      overdue: progress.filter(p => p.status === 'overdue').length
    };

    stats.completionRate = Math.round((stats.completed / progress.length) * 100);

    // Generate timeline
    const timeline = progress.map(p => ({
      date: p.createdAt,
      event: p.onboardingStepId.title,
      status: p.status,
      completedDate: p.completedDate
    }));

    // Calculate performance metrics
    const completedTasks = progress.filter(p => p.status === 'completed');
    const performance = {
      averageCompletionTime: 0,
      onTimeCompletionRate: 0,
      criticalTasksCompleted: completedTasks.filter(p => 
        p.onboardingStepId.priority === 'critical'
      ).length
    };

    if (completedTasks.length > 0) {
      // Calculate average completion time
      const totalCompletionTime = completedTasks.reduce((sum, task) => {
        return sum + (task.completedDate - task.createdAt);
      }, 0);
      performance.averageCompletionTime = Math.round(
        (totalCompletionTime / completedTasks.length) / (1000 * 60 * 60 * 24)
      );

      // Calculate on-time completion rate
      const onTimeCompletions = completedTasks.filter(task => 
        task.completedDate <= task.dueDate
      ).length;
      performance.onTimeCompletionRate = Math.round(
        (onTimeCompletions / completedTasks.length) * 100
      );
    }

    res.json({
      employee: {
        name: `${employee.firstName} ${employee.lastName}`,
        department: employee.department,
        startDate: employee.createdAt
      },
      progress: stats,
      timeline,
      performance
    });
  } catch (error) {
    console.error('Generate employee progress report error:', error);
    res.status(500).json({ message: 'Failed to generate employee progress report' });
  }
});

// Get completion rate report
router.post('/completion-rate', auth, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { startDate, endDate, department } = req.body;

    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockCompletionRate = {
        overall: {
          total: 150,
          completed: 95,
          rate: 63.3
        },
        byDepartment: [
          {
            name: 'Engineering',
            total: 60,
            completed: 42,
            rate: 70
          },
          {
            name: 'Marketing',
            total: 45,
            completed: 25,
            rate: 55.6
          }
        ],
        byPriority: {
          critical: { total: 30, completed: 25, rate: 83.3 },
          high: { total: 45, completed: 30, rate: 66.7 },
          medium: { total: 45, completed: 25, rate: 55.6 },
          low: { total: 30, completed: 15, rate: 50 }
        },
        trend: [
          {
            date: '2024-03-01',
            rate: 58.5
          },
          {
            date: '2024-03-15',
            rate: 63.3
          }
        ]
      };
      return res.json(mockCompletionRate);
    }

    const query = {};
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    if (department) {
      query['user.department'] = department;
    }

    // Get completion rates by department
    const departmentRates = await OnboardingProgress.aggregate([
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
        $match: query
      },
      {
        $group: {
          _id: '$user.department',
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          name: '$_id',
          total: 1,
          completed: 1,
          rate: {
            $multiply: [
              { $divide: ['$completed', '$total'] },
              100
            ]
          }
        }
      }
    ]);

    // Get completion rates by priority
    const priorityRates = await OnboardingProgress.aggregate([
      {
        $lookup: {
          from: 'onboardingsteps',
          localField: 'onboardingStepId',
          foreignField: '_id',
          as: 'step'
        }
      },
      { $unwind: '$step' },
      {
        $match: query
      },
      {
        $group: {
          _id: '$step.priority',
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          priority: '$_id',
          total: 1,
          completed: 1,
          rate: {
            $multiply: [
              { $divide: ['$completed', '$total'] },
              100
            ]
          }
        }
      }
    ]);

    // Calculate overall completion rate
    const overall = departmentRates.reduce((acc, dept) => ({
      total: acc.total + dept.total,
      completed: acc.completed + dept.completed
    }), { total: 0, completed: 0 });

    overall.rate = (overall.total > 0)
      ? Math.round((overall.completed / overall.total) * 100 * 10) / 10
      : 0;

    // Get completion rate trend
    const trend = await OnboardingProgress.aggregate([
      {
        $match: query
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          date: '$_id',
          rate: {
            $multiply: [
              { $divide: ['$completed', '$total'] },
              100
            ]
          }
        }
      },
      { $sort: { date: 1 } }
    ]);

    res.json({
      overall,
      byDepartment: departmentRates,
      byPriority: priorityRates.reduce((acc, item) => {
        acc[item.priority] = {
          total: item.total,
          completed: item.completed,
          rate: Math.round(item.rate * 10) / 10
        };
        return acc;
      }, {}),
      trend
    });
  } catch (error) {
    console.error('Generate completion rate report error:', error);
    res.status(500).json({ message: 'Failed to generate completion rate report' });
  }
});

module.exports = router;
