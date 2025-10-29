const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const OnboardingProgress = require('../models/OnboardingProgress');
const User = require('../models/User');
const router = express.Router();

// Get risk assessment for employees
router.get('/risk-assessment', auth, authorize(['admin', 'hr']), async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockRiskAssessment = {
        highRisk: [
          {
            employeeId: '1',
            name: 'John Doe',
            department: 'Engineering',
            riskScore: 8.5,
            factors: [
              'Multiple overdue tasks',
              'Low completion rate',
              'Missed key trainings'
            ]
          }
        ],
        mediumRisk: [
          {
            employeeId: '2',
            name: 'Jane Smith',
            department: 'Marketing',
            riskScore: 6.2,
            factors: [
              'Some overdue tasks',
              'Average completion rate'
            ]
          }
        ],
        lowRisk: [
          {
            employeeId: '3',
            name: 'Bob Wilson',
            department: 'Sales',
            riskScore: 3.1,
            factors: [
              'Good progress',
              'High completion rate'
            ]
          }
        ]
      };
      return res.json(mockRiskAssessment);
    }

    const employees = await User.find({ role: 'employee' });
    const riskAssessments = await Promise.all(employees.map(async (employee) => {
      const progress = await OnboardingProgress.find({ userId: employee._id })
        .populate('onboardingStepId');

      // Calculate risk factors
      const totalTasks = progress.length;
      const completedTasks = progress.filter(p => p.status === 'completed').length;
      const overdueTasks = progress.filter(p => p.status === 'overdue').length;
      const criticalTasks = progress.filter(p => 
        p.onboardingStepId?.priority === 'critical' && 
        p.status !== 'completed'
      ).length;

      const completionRate = totalTasks ? (completedTasks / totalTasks) : 0;
      
      // Calculate risk score (0-10)
      let riskScore = 0;
      const factors = [];

      // Overdue tasks impact
      if (overdueTasks > 0) {
        riskScore += overdueTasks * 2;
        factors.push(`${overdueTasks} overdue task(s)`);
      }

      // Critical tasks impact
      if (criticalTasks > 0) {
        riskScore += criticalTasks * 1.5;
        factors.push(`${criticalTasks} incomplete critical task(s)`);
      }

      // Completion rate impact
      if (completionRate < 0.3) {
        riskScore += 3;
        factors.push('Low completion rate');
      } else if (completionRate < 0.6) {
        riskScore += 1.5;
        factors.push('Moderate completion rate');
      }

      // Cap risk score at 10
      riskScore = Math.min(10, riskScore);

      return {
        employeeId: employee._id,
        name: `${employee.firstName} ${employee.lastName}`,
        department: employee.department,
        riskScore,
        factors
      };
    }));

    // Categorize by risk level
    const riskAssessment = {
      highRisk: riskAssessments.filter(a => a.riskScore >= 7),
      mediumRisk: riskAssessments.filter(a => a.riskScore >= 4 && a.riskScore < 7),
      lowRisk: riskAssessments.filter(a => a.riskScore < 4)
    };

    res.json(riskAssessment);
  } catch (error) {
    console.error('Risk assessment error:', error);
    res.status(500).json({ message: 'Failed to generate risk assessment' });
  }
});

// Get performance predictions
router.get('/performance-prediction', auth, authorize(['admin', 'hr']), async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockPredictions = {
        predictions: [
          {
            progressId: '1',
            stepTitle: 'Security Training Completion',
            currentStatus: 'In Progress',
            metrics: {
              completion: 35,
              quality: 82,
              velocity: 3.5
            },
            risk: {
              score: 75,
              factors: ['Past deadline history', 'Complex requirements', 'Dependencies'],
              trend: 'increasing'
            },
            timeline: {
              startDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
              dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
              predictedCompletion: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              buffer: -2
            },
            confidence: {
              score: 85,
              factors: ['Historical data', 'Similar task completion patterns']
            },
            delayProbability: 65,
            recommendations: [
              'Allocate additional resources',
              'Break down complex requirements',
              'Schedule daily check-ins'
            ]
          },
          {
            progressId: '2',
            stepTitle: 'Documentation Review',
            currentStatus: 'Not Started',
            metrics: {
              completion: 0,
              quality: 90,
              velocity: 4.2
            },
            risk: {
              score: 25,
              factors: ['Good preparation', 'Clear requirements'],
              trend: 'stable'
            },
            timeline: {
              startDate: new Date(Date.now()),
              dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
              predictedCompletion: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000),
              buffer: 2
            },
            confidence: {
              score: 92,
              factors: ['Similar tasks completed', 'Available resources']
            },
            delayProbability: 15,
            recommendations: [
              'Start early to maintain buffer',
              'Review documentation templates',
              'Set up review checkpoints'
            ]
          },
          {
            progressId: '3',
            stepTitle: 'Team Integration Activities',
            currentStatus: 'In Progress',
            metrics: {
              completion: 60,
              quality: 95,
              velocity: 5.0
            },
            risk: {
              score: 15,
              factors: ['Strong team support', 'Clear guidelines'],
              trend: 'decreasing'
            },
            timeline: {
              startDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
              dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              predictedCompletion: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
              buffer: 2
            },
            confidence: {
              score: 95,
              factors: ['Consistent progress', 'High engagement']
            },
            delayProbability: 10,
            recommendations: [
              'Continue current pace',
              'Document successful practices',
              'Prepare for final review'
            ]
          }
        ],
        metadata: {
          lastUpdated: new Date(),
          dataPoints: 150,
          modelVersion: '2.1.0'
        }
      };
      return res.json(mockPredictions);
    }

    const employees = await User.find({ role: 'employee' });
    const predictions = await Promise.all(employees.map(async (employee) => {
      const progress = await OnboardingProgress.find({ userId: employee._id })
        .populate('onboardingStepId');

      // Calculate prediction factors
      const totalTasks = progress.length;
      const completedTasks = progress.filter(p => p.status === 'completed');
      const remainingTasks = progress.filter(p => p.status !== 'completed');

      if (totalTasks === 0 || completedTasks.length === 0) {
        return null;
      }

      // Calculate average completion time for completed tasks
      const avgCompletionTime = completedTasks.reduce((sum, task) => {
        const completionTime = task.completedDate - task.createdAt;
        return sum + completionTime;
      }, 0) / completedTasks.length;

      // Predict completion date based on current progress
      const remainingTime = avgCompletionTime * remainingTasks.length;
      const predictedCompletionDate = new Date(Date.now() + remainingTime);

      // Calculate confidence based on various factors
      let confidence = 0.7; // Base confidence
      const factors = ['Historical completion rate'];

      // Adjust confidence based on completion consistency
      const completionRates = completedTasks.map(task => {
        const expectedTime = task.onboardingStepId.estimatedDuration * 24 * 60 * 60 * 1000;
        const actualTime = task.completedDate - task.createdAt;
        return actualTime / expectedTime;
      });

      const rateVariance = Math.variance(completionRates);
      if (rateVariance < 0.2) {
        confidence += 0.1;
        factors.push('Consistent completion times');
      }

      // Adjust confidence based on recent performance
      const recentTasks = completedTasks.slice(-3);
      const recentCompletionRate = recentTasks.filter(task => {
        const expectedTime = task.onboardingStepId.estimatedDuration * 24 * 60 * 60 * 1000;
        const actualTime = task.completedDate - task.createdAt;
        return actualTime <= expectedTime;
      }).length / recentTasks.length;

      if (recentCompletionRate >= 0.7) {
        confidence += 0.1;
        factors.push('Strong recent performance');
      }

      return {
        employeeId: employee._id,
        name: `${employee.firstName} ${employee.lastName}`,
        department: employee.department,
        predictedCompletionDate,
        confidence,
        factors
      };
    }));

    // Filter out null predictions and sort by confidence
    const validPredictions = predictions
      .filter(p => p !== null)
      .sort((a, b) => b.confidence - a.confidence);

    res.json({ predictions: validPredictions });
  } catch (error) {
    console.error('Performance prediction error:', error);
    res.status(500).json({ message: 'Failed to generate performance predictions' });
  }
});

// Get risk alerts
router.get('/risk-alerts', auth, authorize(['admin', 'hr', 'manager']), async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockAlerts = {
        alerts: [
          {
            id: '1',
            type: 'high_risk',
            task: {
              title: 'Security Training',
              description: 'Complete mandatory security training modules',
              progress: 25
            },
            user: {
              name: 'John Doe',
              department: 'Engineering',
              performance: 75
            },
            riskScore: 85,
            dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            recommendations: [
              'Schedule training session immediately',
              'Review prerequisites',
              'Contact supervisor for guidance'
            ],
            impact: {
              severity: 'high',
              areas: ['Security Compliance', 'Team Access', 'Project Timeline']
            },
            trends: {
              performance: 'declining',
              lastUpdated: new Date()
            }
          },
          {
            id: '2',
            type: 'medium_risk',
            task: {
              title: 'Project Documentation',
              description: 'Complete project onboarding documentation',
              progress: 45
            },
            user: {
              name: 'Jane Smith',
              department: 'Marketing',
              performance: 82
            },
            riskScore: 65,
            dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            recommendations: [
              'Start documentation process now',
              'Request template from team lead',
              'Schedule review meeting'
            ],
            impact: {
              severity: 'medium',
              areas: ['Knowledge Transfer', 'Team Collaboration']
            },
            trends: {
              performance: 'improving',
              lastUpdated: new Date()
            }
          },
          {
            id: '3',
            type: 'low_risk',
            task: {
              title: 'Team Introduction',
              description: 'Complete team introductions and initial meetings',
              progress: 75
            },
            user: {
              name: 'Mike Wilson',
              department: 'Sales',
              performance: 90
            },
            riskScore: 25,
            dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            recommendations: [
              'Schedule final team meetings',
              'Document key contacts'
            ],
            impact: {
              severity: 'low',
              areas: ['Team Integration']
            },
            trends: {
              performance: 'stable',
              lastUpdated: new Date()
            }
          }
        ]
      };
      return res.json(mockAlerts);
    }

    const alerts = [];
    const employees = await User.find({ role: 'employee' });

    for (const employee of employees) {
      const progress = await OnboardingProgress.find({ userId: employee._id })
        .populate('onboardingStepId');

      // Check for overdue critical tasks
      const overdueCritical = progress.filter(p => 
        p.onboardingStepId?.priority === 'critical' && 
        p.status === 'overdue'
      );

      if (overdueCritical.length > 0) {
        alerts.push({
          type: 'high_risk',
          employee: {
            id: employee._id,
            name: `${employee.firstName} ${employee.lastName}`,
            department: employee.department
          },
          description: `${overdueCritical.length} critical task(s) overdue`,
          createdAt: new Date(),
          status: 'active'
        });
      }

      // Check for sudden drop in completion rate
      const recentTasks = progress.filter(p => 
        (new Date() - p.createdAt) <= 7 * 24 * 60 * 60 * 1000
      );

      if (recentTasks.length >= 3) {
        const completionRate = recentTasks.filter(p => 
          p.status === 'completed'
        ).length / recentTasks.length;

        if (completionRate < 0.3) {
          alerts.push({
            type: 'medium_risk',
            employee: {
              id: employee._id,
              name: `${employee.firstName} ${employee.lastName}`,
              department: employee.department
            },
            description: 'Low completion rate in past week',
            createdAt: new Date(),
            status: 'active'
          });
        }
      }

      // Check for consecutive task failures
      const consecutiveFailures = progress.filter(p =>
        p.status === 'overdue' &&
        new Date(p.dueDate) < new Date()
      ).length;

      if (consecutiveFailures >= 3) {
        alerts.push({
          type: 'high_risk',
          employee: {
            id: employee._id,
            name: `${employee.firstName} ${employee.lastName}`,
            department: employee.department
          },
          description: `${consecutiveFailures} consecutive task failures`,
          createdAt: new Date(),
          status: 'active'
        });
      }
    }

    // Sort alerts by type (high_risk first) and creation date
    alerts.sort((a, b) => {
      if (a.type === 'high_risk' && b.type !== 'high_risk') return -1;
      if (a.type !== 'high_risk' && b.type === 'high_risk') return 1;
      return b.createdAt - a.createdAt;
    });

    res.json({ alerts });
  } catch (error) {
    console.error('Risk alerts error:', error);
    res.status(500).json({ message: 'Failed to generate risk alerts' });
  }
});

// Get ML analytics
router.get('/analytics', auth, authorize(['admin', 'hr', 'manager']), async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockAnalytics = {
        departmentPerformance: [
          {
            department: 'Engineering',
            metrics: {
              completionRate: 85,
              avgRiskScore: 2.3,
              efficiency: 88,
              qualityScore: 92,
              totalEmployees: 12,
              activeOnboarding: 4
            },
            trends: {
              weekly: {
                completion: [82, 84, 85, 87, 85],
                risk: [2.5, 2.4, 2.3, 2.3, 2.3]
              },
              monthly: {
                improvement: 3.5,
                riskChange: -0.2
              }
            },
            benchmarks: {
              industryAvg: 80,
              companyAvg: 82,
              historicalBest: 94
            },
            insights: [
              'Consistent improvement in completion rates',
              'Risk scores trending downward',
              'Above industry average performance'
            ]
          },
          {
            department: 'Marketing',
            metrics: {
              completionRate: 92,
              avgRiskScore: 1.8,
              efficiency: 94,
              qualityScore: 95,
              totalEmployees: 8,
              activeOnboarding: 3
            },
            trends: {
              weekly: {
                completion: [88, 90, 91, 92, 92],
                risk: [2.0, 1.9, 1.8, 1.8, 1.8]
              },
              monthly: {
                improvement: 4.2,
                riskChange: -0.3
              }
            },
            benchmarks: {
              industryAvg: 82,
              companyAvg: 84,
              historicalBest: 96
            },
            insights: [
              'Highest completion rate across departments',
              'Excellent quality scores',
              'Effective onboarding processes'
            ]
          },
          {
            department: 'Sales',
            metrics: {
              completionRate: 78,
              avgRiskScore: 3.5,
              efficiency: 82,
              qualityScore: 85,
              totalEmployees: 15,
              activeOnboarding: 6
            },
            trends: {
              weekly: {
                completion: [75, 76, 77, 78, 78],
                risk: [3.8, 3.7, 3.6, 3.5, 3.5]
              },
              monthly: {
                improvement: 2.8,
                riskChange: -0.3
              }
            },
            benchmarks: {
              industryAvg: 78,
              companyAvg: 82,
              historicalBest: 88
            },
            insights: [
              'Steady improvement needed',
              'Higher than average risk scores',
              'Additional support recommended'
            ]
          }
        ],
        stats: {
          totalOnboarding: 45,
          completedThisMonth: 12,
          averageCompletionTime: 14,
          riskDistribution: {
            low: 65,
            medium: 25,
            high: 10
          }
        },
        weeklyTrend: [
          { week: '2023-W42', completions: 3, newStarts: 2, riskScore: 2.1 },
          { week: '2023-W43', completions: 4, newStarts: 3, riskScore: 2.3 },
          { week: '2023-W44', completions: 5, newStarts: 2, riskScore: 2.0 }
        ]
      };
      return res.json(mockAnalytics);
    }

    // Production logic here (similar to mock structure)
    // ...
    
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ message: 'Failed to generate analytics' });
  }
});

// Get ML insights
router.get('/insights', auth, authorize(['admin', 'hr', 'manager']), async (req, res) => {
  try {
    // For development mode, return mock data
    if (process.env.NODE_ENV === 'development') {
      const mockInsights = {
        insights: [
          {
            title: 'Completion Rate Improvement',
            description: 'Engineering department shows 15% improvement in completion rates over the last month',
            type: 'positive',
            confidence: 92,
            impact: 'High',
            actionItems: [
              'Share best practices with other departments',
              'Document successful strategies',
              'Recognize top performers'
            ]
          },
          {
            title: 'Risk Factor Alert',
            description: 'Three employees in Sales department showing high risk patterns with critical tasks',
            type: 'warning',
            confidence: 88,
            impact: 'Critical',
            actionItems: [
              'Schedule immediate review meetings',
              'Assign mentors to at-risk employees',
              'Adjust task timelines if needed',
              'Increase check-in frequency'
            ]
          },
          {
            title: 'Efficiency Pattern',
            description: 'Marketing team completes documentation tasks 30% faster than average',
            type: 'positive',
            confidence: 95,
            impact: 'Medium',
            actionItems: [
              'Analyze and document efficient processes',
              'Create best practices guide',
              'Plan knowledge sharing sessions'
            ]
          },
          {
            title: 'Training Optimization',
            description: 'Pattern suggests need for early security training intervention',
            type: 'info',
            confidence: 85,
            impact: 'Medium',
            actionItems: [
              'Review training schedule optimization',
              'Prepare additional resource materials',
              'Consider pre-training assessments'
            ]
          }
        ],
        metadata: {
          generatedAt: new Date(),
          dataPoints: 250,
          confidence: 90,
          nextUpdate: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      };
      return res.json(mockInsights);
    }

    // Production logic here (similar to mock structure)
    // ...
    
  } catch (error) {
    console.error('Insights error:', error);
    res.status(500).json({ message: 'Failed to generate insights' });
  }
});

module.exports = router;
