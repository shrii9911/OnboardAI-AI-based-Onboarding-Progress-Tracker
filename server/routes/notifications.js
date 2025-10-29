const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const OnboardingProgress = require('../models/OnboardingProgress');
const User = require('../models/User');
const router = express.Router();

// Get user notifications
router.get('/', auth, async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockNotifications = [
        {
          id: '1',
          type: 'task_assigned',
          title: 'New Task Assigned',
          message: 'You have been assigned a new onboarding task: IT Security Training',
          isRead: false,
          createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
        },
        {
          id: '2',
          type: 'task_due',
          title: 'Task Due Soon',
          message: 'The Company Introduction task is due in 2 days',
          isRead: true,
          createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      ];
      return res.json(mockNotifications);
    }

    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.json(notifications);
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
});

// Mark notification as read
router.put('/:notificationId/read', auth, async (req, res) => {
  try {
    const { notificationId } = req.params;

    // For development mode, return success
    if (process.env.NODE_ENV === 'development') {
      return res.json({ message: 'Notification marked as read' });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json(notification);
  } catch (error) {
    console.error('Mark notification as read error:', error);
    res.status(500).json({ message: 'Failed to mark notification as read' });
  }
});

// Send overdue task alerts
router.post('/send-overdue-alerts', auth, authorize(['admin', 'hr']), async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockAlerts = {
        totalAlerts: 5,
        sentTo: [
          {
            userId: '1',
            name: 'John Doe',
            tasks: ['IT Security Training', 'Company Policy Review']
          },
          {
            userId: '2',
            name: 'Jane Smith',
            tasks: ['HR Documentation', 'Team Introduction']
          }
        ]
      };
      return res.json(mockAlerts);
    }

    const overdueTasks = await OnboardingProgress.find({
      status: { $in: ['pending', 'in_progress'] },
      dueDate: { $lt: new Date() }
    }).populate('userId onboardingStepId');

    const alertsByUser = {};

    // Group overdue tasks by user
    overdueTasks.forEach(task => {
      if (!alertsByUser[task.userId._id]) {
        alertsByUser[task.userId._id] = {
          userId: task.userId._id,
          name: `${task.userId.firstName} ${task.userId.lastName}`,
          tasks: []
        };
      }
      alertsByUser[task.userId._id].tasks.push(task.onboardingStepId.title);
    });

    // Create notifications for each user
    const notifications = Object.values(alertsByUser).map(alert => ({
      userId: alert.userId,
      type: 'task_overdue',
      title: 'Overdue Tasks Alert',
      message: `You have ${alert.tasks.length} overdue tasks: ${alert.tasks.join(', ')}`,
      isRead: false
    }));

    await Notification.insertMany(notifications);

    res.json({
      totalAlerts: notifications.length,
      sentTo: Object.values(alertsByUser)
    });
  } catch (error) {
    console.error('Send overdue alerts error:', error);
    res.status(500).json({ message: 'Failed to send overdue alerts' });
  }
});

// Get notification preferences
router.get('/preferences', auth, async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockPreferences = {
        email: {
          taskAssigned: true,
          taskDue: true,
          taskOverdue: true,
          weeklyDigest: false
        },
        inApp: {
          taskAssigned: true,
          taskDue: true,
          taskOverdue: true,
          announcements: true
        }
      };
      return res.json(mockPreferences);
    }

    const user = await User.findById(req.user._id).select('notificationPreferences');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user.notificationPreferences);
  } catch (error) {
    console.error('Get notification preferences error:', error);
    res.status(500).json({ message: 'Failed to fetch notification preferences' });
  }
});

// Update notification preferences
router.put('/preferences', auth, async (req, res) => {
  try {
    const { preferences } = req.body;

    // For development mode, return success
    if (process.env.NODE_ENV === 'development') {
      return res.json({
        message: 'Notification preferences updated successfully',
        preferences
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { notificationPreferences: preferences },
      { new: true }
    ).select('notificationPreferences');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Notification preferences updated successfully',
      preferences: user.notificationPreferences
    });
  } catch (error) {
    console.error('Update notification preferences error:', error);
    res.status(500).json({ message: 'Failed to update notification preferences' });
  }
});

module.exports = router;
