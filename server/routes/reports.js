const express = require('express');
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs').promises;
const Report = require('../models/Report');
const OnboardingProgress = require('../models/OnboardingProgress');
const User = require('../models/User');
const OnboardingStep = require('../models/OnboardingStep');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Generate onboarding summary report
router.post('/onboarding-summary', auth, requireRole('admin', 'hr', 'manager'), async (req, res) => {
  try {
    const { filters = {} } = req.body;
    const { dateRange, departments, status, employees } = filters;

    // Build query filters
    const queryFilter = {};
    
    if (dateRange?.startDate && dateRange?.endDate) {
      queryFilter.createdAt = {
        $gte: new Date(dateRange.startDate),
        $lte: new Date(dateRange.endDate)
      };
    }

    if (departments && departments.length > 0) {
      const userIds = await User.find({ department: { $in: departments } }).select('_id');
      queryFilter.userId = { $in: userIds.map(u => u._id) };
    }

    if (employees && employees.length > 0) {
      queryFilter.userId = { $in: employees };
    }

    if (status && status.length > 0) {
      queryFilter.status = { $in: status };
    }

    // Get progress data
    const progress = await OnboardingProgress.find(queryFilter)
      .populate('userId', 'firstName lastName department position email')
      .populate('onboardingStepId', 'title category priority estimatedDuration')
      .sort({ createdAt: -1 });

    // Calculate summary statistics
    const stats = {
      totalEmployees: [...new Set(progress.map(p => p.userId._id.toString()))].length,
      totalTasks: progress.length,
      completedTasks: progress.filter(p => p.status === 'completed').length,
      pendingTasks: progress.filter(p => p.status === 'pending').length,
      inProgressTasks: progress.filter(p => p.status === 'in_progress').length,
      overdueTasks: progress.filter(p => p.status === 'overdue').length,
      averageCompletionTime: 0
    };

    // Calculate average completion time
    const completedTasks = progress.filter(p => p.status === 'completed' && p.completedDate);
    if (completedTasks.length > 0) {
      const totalTime = completedTasks.reduce((sum, task) => {
        const timeDiff = task.completedDate - task.createdAt;
        return sum + (timeDiff / (1000 * 60 * 60 * 24)); // Convert to days
      }, 0);
      stats.averageCompletionTime = Math.round(totalTime / completedTasks.length);
    }

    // Generate insights
    const insights = [];
    
    if (stats.overdueTasks > stats.totalTasks * 0.1) {
      insights.push({
        type: 'warning',
        title: 'High Overdue Rate',
        description: `${stats.overdueTasks} tasks (${((stats.overdueTasks / stats.totalTasks) * 100).toFixed(1)}%) are overdue`
      });
    }

    const completionRate = (stats.completedTasks / stats.totalTasks) * 100;
    if (completionRate > 80) {
      insights.push({
        type: 'positive',
        title: 'Good Completion Rate',
        description: `${completionRate.toFixed(1)}% of tasks have been completed`
      });
    }

    // Department breakdown
    const departmentStats = {};
    progress.forEach(task => {
      const dept = task.userId.department;
      if (!departmentStats[dept]) {
        departmentStats[dept] = { total: 0, completed: 0, overdue: 0 };
      }
      departmentStats[dept].total++;
      if (task.status === 'completed') departmentStats[dept].completed++;
      if (task.status === 'overdue') departmentStats[dept].overdue++;
    });

    // Create report record
    const report = new Report({
      title: 'Onboarding Summary Report',
      type: 'onboarding_summary',
      generatedBy: req.user._id,
      filters,
      data: {
        summary: stats,
        insights,
        detailedData: {
          progress,
          departmentStats
        }
      }
    });

    await report.save();

    res.json({
      message: 'Report generated successfully',
      reportId: report._id,
      stats,
      insights,
      departmentStats
    });
  } catch (error) {
    console.error('Generate onboarding summary error:', error);
    res.status(500).json({ message: 'Failed to generate report' });
  }
});

// Generate PDF report
router.post('/pdf/:reportId', auth, async (req, res) => {
  try {
    const { reportId } = req.params;
    
    const report = await Report.findById(reportId)
      .populate('generatedBy', 'firstName lastName');
    
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    // Check access permissions
    if (req.user._id.toString() !== report.generatedBy._id.toString() && 
        !['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Generate HTML content for PDF
    const htmlContent = await generateReportHTML(report);

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '20mm',
        bottom: '20mm',
        left: '20mm'
      }
    });

    await browser.close();

    // Save PDF file
    const fileName = `onboarding-report-${reportId}-${Date.now()}.pdf`;
    const filePath = path.join(__dirname, '../uploads', fileName);
    
    // Ensure uploads directory exists
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, pdfBuffer);

    // Update report with file path
    report.filePath = filePath;
    report.isGenerated = true;
    await report.save();

    // Send PDF file
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(pdfBuffer);

    // Clean up file after sending (optional - could be done by cron job)
    setTimeout(async () => {
      try {
        await fs.unlink(filePath);
      } catch (error) {
        console.error('Error deleting PDF file:', error);
      }
    }, 60000); // Delete after 1 minute

  } catch (error) {
    console.error('Generate PDF error:', error);
    res.status(500).json({ message: 'Failed to generate PDF' });
  }
});

// Get report history
router.get('/history', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    
    let filter = {};
    
    // Non-admin users can only see their own reports
    if (!['admin', 'hr'].includes(req.user.role)) {
      filter.generatedBy = req.user._id;
    }

    const reports = await Report.find(filter)
      .populate('generatedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Report.countDocuments(filter);

    res.json({
      reports,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get report history error:', error);
    res.status(500).json({ message: 'Failed to fetch report history' });
  }
});

// Get specific report details
router.get('/:reportId', auth, async (req, res) => {
  try {
    const { reportId } = req.params;
    
    const report = await Report.findById(reportId)
      .populate('generatedBy', 'firstName lastName');
    
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    // Check access permissions
    if (req.user._id.toString() !== report.generatedBy._id.toString() && 
        !['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ report });
  } catch (error) {
    console.error('Get report error:', error);
    res.status(500).json({ message: 'Failed to fetch report' });
  }
});

// Delete report
router.delete('/:reportId', auth, async (req, res) => {
  try {
    const { reportId } = req.params;
    
    const report = await Report.findById(reportId);
    
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    // Check access permissions
    if (req.user._id.toString() !== report.generatedBy._id.toString() && 
        !['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Delete PDF file if exists
    if (report.filePath) {
      try {
        await fs.unlink(report.filePath);
      } catch (error) {
        console.error('Error deleting PDF file:', error);
      }
    }

    await Report.findByIdAndDelete(reportId);

    res.json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({ message: 'Failed to delete report' });
  }
});

// Generate department performance report
router.post('/department-performance', auth, requireRole('admin', 'hr'), async (req, res) => {
  try {
    const { departments, dateRange } = req.body;

    const filter = {};
    
    if (dateRange?.startDate && dateRange?.endDate) {
      filter.createdAt = {
        $gte: new Date(dateRange.startDate),
        $lte: new Date(dateRange.endDate)
      };
    }

    if (departments && departments.length > 0) {
      const userIds = await User.find({ department: { $in: departments } }).select('_id');
      filter.userId = { $in: userIds.map(u => u._id) };
    }

    // Get department statistics
    const departmentStats = await OnboardingProgress.aggregate([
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
        $match: filter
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
          },
          avgRiskScore: { $avg: '$mlPredictions.riskScore' },
          avgCompletionTime: {
            $avg: {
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
      },
      {
        $project: {
          department: '$_id',
          totalTasks: 1,
          completedTasks: 1,
          overdueTasks: 1,
          completionRate: {
            $multiply: [{ $divide: ['$completedTasks', '$totalTasks'] }, 100]
          },
          overdueRate: {
            $multiply: [{ $divide: ['$overdueTasks', '$totalTasks'] }, 100]
          },
          avgRiskScore: { $round: ['$avgRiskScore', 2] },
          avgCompletionTime: { $round: ['$avgCompletionTime', 1] }
        }
      },
      { $sort: { completionRate: -1 } }
    ]);

    // Create report
    const report = new Report({
      title: 'Department Performance Report',
      type: 'department_report',
      generatedBy: req.user._id,
      filters: { departments, dateRange },
      data: {
        summary: {
          totalDepartments: departmentStats.length,
          averageCompletionRate: departmentStats.reduce((sum, dept) => sum + dept.completionRate, 0) / departmentStats.length,
          totalTasks: departmentStats.reduce((sum, dept) => sum + dept.totalTasks, 0)
        },
        detailedData: departmentStats
      }
    });

    await report.save();

    res.json({
      message: 'Department performance report generated successfully',
      reportId: report._id,
      departmentStats
    });
  } catch (error) {
    console.error('Generate department performance report error:', error);
    res.status(500).json({ message: 'Failed to generate department performance report' });
  }
});

// Helper function to generate HTML content for PDF
async function generateReportHTML(report) {
  const { data, title, type, generatedBy, createdAt } = report;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${title}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 800px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          text-align: center;
          border-bottom: 2px solid #007bff;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .header h1 {
          color: #007bff;
          margin: 0;
        }
        .header p {
          margin: 5px 0;
          color: #666;
        }
        .summary {
          background-color: #f8f9fa;
          padding: 20px;
          border-radius: 5px;
          margin-bottom: 30px;
        }
        .summary h2 {
          color: #007bff;
          margin-top: 0;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin: 20px 0;
        }
        .stat-card {
          background: white;
          padding: 15px;
          border-radius: 5px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          text-align: center;
        }
        .stat-number {
          font-size: 2em;
          font-weight: bold;
          color: #007bff;
        }
        .stat-label {
          color: #666;
          margin-top: 5px;
        }
        .insights {
          margin: 30px 0;
        }
        .insight {
          padding: 15px;
          margin: 10px 0;
          border-radius: 5px;
          border-left: 4px solid #007bff;
        }
        .insight.positive {
          background-color: #d4edda;
          border-left-color: #28a745;
        }
        .insight.warning {
          background-color: #fff3cd;
          border-left-color: #ffc107;
        }
        .insight.info {
          background-color: #d1ecf1;
          border-left-color: #17a2b8;
        }
        .table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
        }
        .table th, .table td {
          border: 1px solid #ddd;
          padding: 12px;
          text-align: left;
        }
        .table th {
          background-color: #007bff;
          color: white;
        }
        .table tr:nth-child(even) {
          background-color: #f2f2f2;
        }
        .footer {
          margin-top: 50px;
          text-align: center;
          color: #666;
          font-size: 0.9em;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${title}</h1>
        <p>Generated by: ${generatedBy.firstName} ${generatedBy.lastName}</p>
        <p>Generated on: ${new Date(createdAt).toLocaleDateString()}</p>
      </div>

      <div class="summary">
        <h2>Executive Summary</h2>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-number">${data.summary.totalEmployees || 0}</div>
            <div class="stat-label">Total Employees</div>
          </div>
          <div class="stat-card">
            <div class="stat-number">${data.summary.totalTasks || 0}</div>
            <div class="stat-label">Total Tasks</div>
          </div>
          <div class="stat-card">
            <div class="stat-number">${data.summary.completedTasks || 0}</div>
            <div class="stat-label">Completed Tasks</div>
          </div>
          <div class="stat-card">
            <div class="stat-number">${data.summary.averageCompletionTime || 0}</div>
            <div class="stat-label">Avg Completion Time (days)</div>
          </div>
        </div>
      </div>

      ${data.insights && data.insights.length > 0 ? `
        <div class="insights">
          <h2>Key Insights</h2>
          ${data.insights.map(insight => `
            <div class="insight ${insight.type}">
              <strong>${insight.title}</strong><br>
              ${insight.description}
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${data.detailedData && data.detailedData.departmentStats ? `
        <h2>Department Breakdown</h2>
        <table class="table">
          <thead>
            <tr>
              <th>Department</th>
              <th>Total Tasks</th>
              <th>Completed</th>
              <th>Overdue</th>
              <th>Completion Rate</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(data.detailedData.departmentStats).map(([dept, stats]) => `
              <tr>
                <td>${dept}</td>
                <td>${stats.total}</td>
                <td>${stats.completed}</td>
                <td>${stats.overdue}</td>
                <td>${((stats.completed / stats.total) * 100).toFixed(1)}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}

      <div class="footer">
        <p>This report was generated automatically by OnboardAI system.</p>
        <p>For questions or support, please contact your HR department.</p>
      </div>
    </body>
    </html>
  `;

  return html;
}

module.exports = router;
