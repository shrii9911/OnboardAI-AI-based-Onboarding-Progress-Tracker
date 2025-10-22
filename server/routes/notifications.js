const express = require('express');
const nodemailer = require('nodemailer');
const OnboardingProgress = require('../models/OnboardingProgress');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Email transporter configuration
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'your-email@gmail.com',
    pass: process.env.EMAIL_PASS || 'your-app-password'
  }
});

// Mock Slack webhook function
const sendSlackNotification = async (webhookUrl, message) => {
  try {
    // In a real implementation, you would send actual HTTP request to Slack
    console.log('Slack notification (mocked):', {
      webhookUrl,
      message
    });
    return { success: true, message: 'Slack notification sent (mocked)' };
  } catch (error) {
    console.error('Slack notification error:', error);
    return { success: false, error: error.message };
  }
};

// Send email notification
const sendEmailNotification = async (to, subject, htmlContent) => {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER || 'noreply@onboardai.com',
      to,
      subject,
      html: htmlContent
    });
    return { success: true };
  } catch (error) {
    console.error('Email notification error:', error);
    return { success: false, error: error.message };
  }
};

// Send overdue task notifications
router.post('/send-overdue-alerts', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const overdueTasks = await OnboardingProgress.find({
      status: { $in: ['pending', 'in_progress'] },
      dueDate: { $lt: new Date() }
    })
      .populate('userId', 'firstName lastName email preferences')
      .populate('onboardingStepId', 'title category priority');

    const notifications = [];

    for (const task of overdueTasks) {
      const user = task.userId;
      const step = task.onboardingStepId;

      if (!user || !step) continue;

      // Send email notification if user has email notifications enabled
      if (user.preferences?.notifications?.email) {
        const emailSubject = `OnboardAI Alert: Overdue Task - ${step.title}`;
        const emailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #dc3545;">OnboardAI Alert</h2>
            <p>Hello ${user.firstName},</p>
            <p>This is to inform you that you have an overdue onboarding task:</p>
            <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
              <h3 style="margin-top: 0;">${step.title}</h3>
              <p><strong>Category:</strong> ${step.category}</p>
              <p><strong>Priority:</strong> ${step.priority}</p>
              <p><strong>Due Date:</strong> ${new Date(task.dueDate).toLocaleDateString()}</p>
              <p><strong>Days Overdue:</strong> ${Math.ceil((new Date() - task.dueDate) / (1000 * 60 * 60 * 24))}</p>
            </div>
            <p>Please complete this task as soon as possible to stay on track with your onboarding process.</p>
            <p>If you have any questions or need assistance, please contact your manager or HR department.</p>
            <hr style="margin: 30px 0;">
            <p style="color: #666; font-size: 0.9em;">This is an automated message from OnboardAI. Please do not reply to this email.</p>
          </div>
        `;

        const emailResult = await sendEmailNotification(user.email, emailSubject, emailHtml);
        notifications.push({
          type: 'email',
          recipient: user.email,
          task: step.title,
          result: emailResult
        });
      }

      // Add alert to task
      task.alerts.push({
        type: 'overdue',
        message: `Task is overdue by ${Math.ceil((new Date() - task.dueDate) / (1000 * 60 * 60 * 24))} days`,
        severity: 'high',
        isRead: false
      });

      await task.save();
    }

    res.json({
      message: `Processed ${overdueTasks.length} overdue tasks`,
      notifications: notifications.length,
      details: notifications
    });
  } catch (error) {
    console.error('Send overdue alerts error:', error);
    res.status(500).json({ message: 'Failed to send overdue alerts' });
  }
});

// Send high-risk task notifications
router.post('/send-risk-alerts', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const highRiskTasks = await OnboardingProgress.find({
      'mlPredictions.riskScore': { $gte: 70 },
      status: { $in: ['pending', 'in_progress'] }
    })
      .populate('userId', 'firstName lastName email preferences')
      .populate('onboardingStepId', 'title category priority')
      .populate('assignedBy', 'firstName lastName email');

    const notifications = [];

    for (const task of highRiskTasks) {
      const user = task.userId;
      const step = task.onboardingStepId;
      const assignedBy = task.assignedBy;

      if (!user || !step) continue;

      // Notify the employee
      if (user.preferences?.notifications?.email) {
        const emailSubject = `OnboardAI Risk Alert: ${step.title}`;
        const emailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #ffc107;">OnboardAI Risk Alert</h2>
            <p>Hello ${user.firstName},</p>
            <p>Our AI system has identified that you may need additional support for this onboarding task:</p>
            <div style="background-color: #fff3cd; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
              <h3 style="margin-top: 0;">${step.title}</h3>
              <p><strong>Risk Score:</strong> ${task.mlPredictions.riskScore}/100</p>
              <p><strong>Delay Probability:</strong> ${Math.round(task.mlPredictions.delayProbability * 100)}%</p>
              <p><strong>Due Date:</strong> ${new Date(task.dueDate).toLocaleDateString()}</p>
              <p><strong>Predicted Completion:</strong> ${new Date(task.mlPredictions.predictedCompletionDate).toLocaleDateString()}</p>
            </div>
            <p><strong>Recommendations:</strong></p>
            <ul>
              <li>Consider requesting additional resources or training</li>
              <li>Schedule a check-in with your manager</li>
              <li>Break down the task into smaller, manageable steps</li>
            </ul>
            <p>Don't hesitate to reach out if you need assistance!</p>
          </div>
        `;

        const emailResult = await sendEmailNotification(user.email, emailSubject, emailHtml);
        notifications.push({
          type: 'email',
          recipient: user.email,
          task: step.title,
          result: emailResult
        });
      }

      // Notify the manager/HR
      if (assignedBy && assignedBy.email) {
        const managerEmailSubject = `OnboardAI Manager Alert: High Risk Task - ${user.firstName} ${user.lastName}`;
        const managerEmailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #dc3545;">OnboardAI Manager Alert</h2>
            <p>Hello ${assignedBy.firstName},</p>
            <p>Our AI system has identified a high-risk onboarding task that may need your attention:</p>
            <div style="background-color: #f8d7da; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #dc3545;">
              <h3 style="margin-top: 0;">${step.title}</h3>
              <p><strong>Employee:</strong> ${user.firstName} ${user.lastName} (${user.email})</p>
              <p><strong>Risk Score:</strong> ${task.mlPredictions.riskScore}/100</p>
              <p><strong>Delay Probability:</strong> ${Math.round(task.mlPredictions.delayProbability * 100)}%</p>
              <p><strong>Due Date:</strong> ${new Date(task.dueDate).toLocaleDateString()}</p>
            </div>
            <p><strong>Recommended Actions:</strong></p>
            <ul>
              <li>Schedule a one-on-one meeting with the employee</li>
              <li>Provide additional resources or training</li>
              <li>Consider extending the deadline if necessary</li>
              <li>Assign a mentor or buddy to provide support</li>
            </ul>
          </div>
        `;

        const managerEmailResult = await sendEmailNotification(assignedBy.email, managerEmailSubject, managerEmailHtml);
        notifications.push({
          type: 'email',
          recipient: assignedBy.email,
          task: step.title,
          result: managerEmailResult,
          role: 'manager'
        });
      }

      // Add alert to task
      task.alerts.push({
        type: 'delay_warning',
        message: `High risk of delay detected (${task.mlPredictions.riskScore}/100 risk score)`,
        severity: task.mlPredictions.riskScore > 90 ? 'critical' : 'high',
        isRead: false
      });

      await task.save();
    }

    res.json({
      message: `Processed ${highRiskTasks.length} high-risk tasks`,
      notifications: notifications.length,
      details: notifications
    });
  } catch (error) {
    console.error('Send risk alerts error:', error);
    res.status(500).json({ message: 'Failed to send risk alerts' });
  }
});

// Send completion reminders
router.post('/send-completion-reminders', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { daysBeforeDue = 1 } = req.body;

    const reminderDate = new Date();
    reminderDate.setDate(reminderDate.getDate() + daysBeforeDue);

    const upcomingTasks = await OnboardingProgress.find({
      status: { $in: ['pending', 'in_progress'] },
      dueDate: {
        $gte: new Date(reminderDate.toDateString()),
        $lt: new Date(reminderDate.toDateString() + 'T23:59:59')
      }
    })
      .populate('userId', 'firstName lastName email preferences')
      .populate('onboardingStepId', 'title category priority');

    const notifications = [];

    for (const task of upcomingTasks) {
      const user = task.userId;
      const step = task.onboardingStepId;

      if (!user || !step) continue;

      if (user.preferences?.notifications?.email) {
        const emailSubject = `OnboardAI Reminder: ${step.title} Due Soon`;
        const emailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #007bff;">OnboardAI Reminder</h2>
            <p>Hello ${user.firstName},</p>
            <p>This is a friendly reminder that you have an onboarding task due soon:</p>
            <div style="background-color: #e7f3ff; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #007bff;">
              <h3 style="margin-top: 0;">${step.title}</h3>
              <p><strong>Category:</strong> ${step.category}</p>
              <p><strong>Priority:</strong> ${step.priority}</p>
              <p><strong>Due Date:</strong> ${new Date(task.dueDate).toLocaleDateString()}</p>
              <p><strong>Current Progress:</strong> ${task.completionPercentage}%</p>
            </div>
            <p>Please ensure you complete this task before the due date to stay on track with your onboarding process.</p>
            <p>If you need any assistance or have questions, please don't hesitate to reach out!</p>
          </div>
        `;

        const emailResult = await sendEmailNotification(user.email, emailSubject, emailHtml);
        notifications.push({
          type: 'email',
          recipient: user.email,
          task: step.title,
          result: emailResult
        });
      }

      // Add alert to task
      task.alerts.push({
        type: 'completion_reminder',
        message: `Reminder: Task due on ${new Date(task.dueDate).toLocaleDateString()}`,
        severity: 'medium',
        isRead: false
      });

      await task.save();
    }

    res.json({
      message: `Sent reminders for ${upcomingTasks.length} tasks`,
      notifications: notifications.length,
      details: notifications
    });
  } catch (error) {
    console.error('Send completion reminders error:', error);
    res.status(500).json({ message: 'Failed to send completion reminders' });
  }
});

// Send Slack notifications (mocked)
router.post('/send-slack-notifications', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { webhookUrl, message, channel } = req.body;

    if (!webhookUrl || !message) {
      return res.status(400).json({ message: 'Webhook URL and message are required' });
    }

    const slackMessage = {
      channel: channel || '#onboarding',
      text: message,
      attachments: [
        {
          color: '#007bff',
          fields: [
            {
              title: 'Source',
              value: 'OnboardAI System',
              short: true
            },
            {
              title: 'Timestamp',
              value: new Date().toISOString(),
              short: true
            }
          ]
        }
      ]
    };

    const result = await sendSlackNotification(webhookUrl, slackMessage);

    res.json({
      message: 'Slack notification sent successfully (mocked)',
      result
    });
  } catch (error) {
    console.error('Send Slack notification error:', error);
    res.status(500).json({ message: 'Failed to send Slack notification' });
  }
});

// Get notification preferences
router.get('/preferences', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('preferences');
    
    res.json({
      preferences: user.preferences || {
        theme: 'light',
        notifications: {
          email: true,
          slack: false
        }
      }
    });
  } catch (error) {
    console.error('Get notification preferences error:', error);
    res.status(500).json({ message: 'Failed to fetch notification preferences' });
  }
});

// Update notification preferences
router.put('/preferences', auth, async (req, res) => {
  try {
    const { email, slack } = req.body.notifications;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (email !== undefined) user.preferences.notifications.email = email;
    if (slack !== undefined) user.preferences.notifications.slack = slack;

    await user.save();

    res.json({
      message: 'Notification preferences updated successfully',
      preferences: user.preferences
    });
  } catch (error) {
    console.error('Update notification preferences error:', error);
    res.status(500).json({ message: 'Failed to update notification preferences' });
  }
});

// Test notification system
router.post('/test', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { type = 'email', recipient } = req.body;

    if (type === 'email' && recipient) {
      const testEmailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #007bff;">OnboardAI Test Notification</h2>
          <p>This is a test email from the OnboardAI notification system.</p>
          <p>If you received this email, the notification system is working correctly!</p>
          <hr style="margin: 30px 0;">
          <p style="color: #666; font-size: 0.9em;">Test sent at: ${new Date().toISOString()}</p>
        </div>
      `;

      const result = await sendEmailNotification(recipient, 'OnboardAI Test Notification', testEmailHtml);
      
      res.json({
        message: 'Test email sent successfully',
        result
      });
    } else if (type === 'slack') {
      const result = await sendSlackNotification(
        req.body.webhookUrl || 'https://hooks.slack.com/test',
        {
          text: 'This is a test notification from OnboardAI system (mocked)',
          channel: '#onboarding'
        }
      );

      res.json({
        message: 'Test Slack notification sent successfully (mocked)',
        result
      });
    } else {
      res.status(400).json({ message: 'Invalid test type or missing recipient' });
    }
  } catch (error) {
    console.error('Test notification error:', error);
    res.status(500).json({ message: 'Failed to send test notification' });
  }
});

module.exports = router;
