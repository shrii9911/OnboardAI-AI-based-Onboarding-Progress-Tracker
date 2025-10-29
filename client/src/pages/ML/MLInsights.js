import React, { useState, useEffect, useMemo, useCallback, Component } from 'react';
import toast from 'react-hot-toast';
import apiService from '../../services/api';
import { 
  BarChart3, 
  AlertTriangle, 
  Clock, 
  TrendingUp, 
  CheckCircle2, 
  XCircle,
  AlertCircle,
  ArrowUpCircle,
  ArrowDownCircle,
  ChevronUp,
  ChevronDown,
  Filter,
  RefreshCcw
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const MLInsights = () => {
  const { user } = useAuth();
  
  // State management
  const [predictions, setPredictions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [insights, setInsights] = useState({});
  const [analytics, setAnalytics] = useState({
    departmentPerformance: [],
    stats: {},
    weeklyTrend: []
  });
  
  // Loading states
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [predictionsLoading, setPredictionsLoading] = useState(true);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Error states
  const [alertsError, setAlertsError] = useState(null);
  const [predictionsError, setPredictionsError] = useState(null);
  const [insightsError, setInsightsError] = useState(null);
  const [analyticsError, setAnalyticsError] = useState(null);
  
  // Filters and sorting
  const [riskFilter, setRiskFilter] = useState('all');
  const [sortBy, setSortBy] = useState('risk');
  const [expandedDepartments, setExpandedDepartments] = useState([]);
  
  // Refresh timestamp
  const [lastRefresh, setLastRefresh] = useState(new Date());

  // Utility functions
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getRiskColor = (score) => {
    if (score >= 70) return 'red';
    if (score >= 40) return 'yellow';
    return 'green';
  };

  const getStatusColor = (status) => {
    const statusColors = {
      'Not Started': 'gray',
      'In Progress': 'blue',
      'Blocked': 'red',
      'Review': 'yellow',
      'Completed': 'green'
    };
    return statusColors[status] || 'gray';
  };

  // Refresh function
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        fetchAlerts({ signal: new AbortController().signal }),
        fetchAnalytics({ signal: new AbortController().signal }),
        fetchInsights({ signal: new AbortController().signal }),
        fetchPredictions({ signal: new AbortController().signal })
      ]);
      setLastRefresh(new Date());
      toast.success('Data refreshed successfully');
    } catch (error) {
      toast.error('Failed to refresh data');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Toggle department expansion
  const toggleDepartmentExpansion = useCallback((department) => {
    setExpandedDepartments(prev => 
      prev.includes(department) 
        ? prev.filter(d => d !== department)
        : [...prev, department]
    );
  }, []);

  // Memoized filter function
  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      if (riskFilter === 'all') return true;
      return alert.type === `${riskFilter}_risk`;
    }).sort((a, b) => {
      switch (sortBy) {
        case 'risk':
          return b.riskScore - a.riskScore;
        case 'date':
          return new Date(a.dueDate) - new Date(b.dueDate);
        case 'department':
          return a.user.department.localeCompare(b.user.department);
        default:
          return 0;
      }
    });
  }, [alerts, riskFilter, sortBy]);

  // Data fetching functions
  const fetchAlerts = useCallback(async ({ signal }) => {
    if (!user) return;
    
    setAlertsLoading(true);
    setAlertsError(null);
    try {
      const response = await apiService.ml.getRiskAlerts();
      if (!signal.aborted) {
        setAlerts(response.data.alerts || []);
      }
    } catch (err) {
      if (!signal.aborted && !err.name === 'AbortError') {
        console.error('Error fetching risk alerts:', err);
        setAlertsError('Failed to load risk alerts');
        toast.error('Failed to load risk alerts');
      }
    } finally {
      if (!signal.aborted) setAlertsLoading(false);
    }
  }, [user]);

  const fetchAnalytics = useCallback(async (signal) => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const response = await apiService.ml.getAnalytics();
      if (!signal.aborted) {
        setAnalytics(response.data);
      }
    } catch (err) {
      if (!signal.aborted) {
        console.error('Error fetching analytics:', err);
        setAnalyticsError('Failed to load analytics');
        toast.error('Failed to load analytics');
      }
    } finally {
      if (!signal.aborted) setAnalyticsLoading(false);
    }
  }, []);

  const fetchInsights = useCallback(async (signal) => {
    setInsightsLoading(true);
    setInsightsError(null);
    try {
      const response = await apiService.ml.getInsights();
      if (!signal.aborted) {
        setInsights(response.data);
      }
    } catch (err) {
      if (!signal.aborted) {
        console.error('Error fetching insights:', err);
        setInsightsError('Failed to load insights');
        toast.error('Failed to load insights');
      }
    } finally {
      if (!signal.aborted) setInsightsLoading(false);
    }
  }, []);

  const fetchPredictions = useCallback(async (signal) => {
    setPredictionsLoading(true);
    setPredictionsError(null);
    try {
      if (user?._id) {
        const response = await apiService.ml.getPerformancePrediction();
        if (!signal.aborted) {
          setPredictions(response.data.predictions || []);
        }
      }
    } catch (err) {
      if (!signal.aborted) {
        console.error('Error fetching predictions:', err);
        setPredictionsError('Failed to load predictions');
        toast.error('Failed to load predictions');
      }
    } finally {
      if (!signal.aborted) setPredictionsLoading(false);
    }
  }, [user?._id]);

  // Effect for data fetching
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    Promise.all([
      fetchAlerts(signal),
      fetchAnalytics(signal),
      fetchInsights(signal),
      fetchPredictions(signal)
    ]);

    // Refresh data every 5 minutes
    const interval = setInterval(() => {
      if (!document.hidden) {
        Promise.all([
          fetchAlerts(signal),
          fetchAnalytics(signal),
          fetchInsights(signal),
          fetchPredictions(signal)
        ]);
      }
    }, 5 * 60 * 1000);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [user]);

  const isLoading = alertsLoading || predictionsLoading || insightsLoading || analyticsLoading;

  return (
    <div className="space-y-8 px-4 py-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            ML Insights & Predictions
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            AI-powered insights and predictions for onboarding optimization
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Last updated: {formatDate(lastRefresh)}
          </span>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className={`inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 ${
              isRefreshing ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <RefreshCcw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Risk Alerts */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <AlertTriangle className="h-6 w-6 text-red-500 mr-2" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Risk Alerts</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {filteredAlerts.length} alerts found
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="relative">
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
                className="appearance-none bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md py-2 pl-3 pr-8 text-sm leading-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="all">All Risks</option>
                <option value="high">High Risk</option>
                <option value="medium">Medium Risk</option>
                <option value="low">Low Risk</option>
              </select>
              <Filter className="absolute right-2 top-2.5 h-4 w-4 text-gray-400" />
            </div>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="appearance-none bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md py-2 pl-3 pr-8 text-sm leading-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="risk">Sort by Risk</option>
                <option value="date">Sort by Date</option>
                <option value="department">Sort by Department</option>
              </select>
              <ChevronDown className="absolute right-2 top-2.5 h-4 w-4 text-gray-400" />
            </div>
          </div>
        </div>
        <div className="space-y-4">
          {alertsLoading ? (
            <RiskAlertsSkeleton />
          ) : alertsError ? (
            <div className="text-red-600 dark:text-red-400">{alertsError}</div>
          ) : filteredAlerts.length === 0 ? (
            <p className="text-gray-600 dark:text-gray-400">No alerts match the selected filters</p>
          ) : (
            filteredAlerts.map(alert => (
              <div 
                key={alert.id} 
                className={`p-4 rounded-lg ${
                  alert.type === 'high_risk' ? 'bg-red-50 dark:bg-red-900/20' :
                  alert.type === 'medium_risk' ? 'bg-yellow-50 dark:bg-yellow-900/20' :
                  'bg-blue-50 dark:bg-blue-900/20'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      {alert.task.title}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {alert.user.name} - {alert.user.department}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      {alert.task.description}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      alert.type === 'high_risk' ? 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200' :
                      alert.type === 'medium_risk' ? 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200' :
                      'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200'
                    }`}>
                      Risk Score: {Math.round(alert.riskScore)}%
                    </span>
                    <div className="mt-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        Progress: {alert.task.progress}%
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-center space-x-4 text-sm text-gray-600 dark:text-gray-400">
                    <span className="flex items-center">
                      <Clock className="h-4 w-4 mr-1" />
                      Due: {new Date(alert.dueDate).toLocaleDateString()}
                    </span>
                    <span className={`flex items-center ${
                      alert.trends.performance === 'improving' ? 'text-green-600 dark:text-green-400' :
                      alert.trends.performance === 'declining' ? 'text-red-600 dark:text-red-400' :
                      'text-gray-600 dark:text-gray-400'
                    }`}>
                      {alert.trends.performance === 'improving' ? <ArrowUpCircle className="h-4 w-4 mr-1" /> :
                       alert.trends.performance === 'declining' ? <ArrowDownCircle className="h-4 w-4 mr-1" /> :
                       <AlertCircle className="h-4 w-4 mr-1" />}
                      {alert.trends.performance}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {alert.recommendations.map((rec, i) => (
                      <p key={i} className="text-sm flex items-start">
                        <span className="text-red-500 mr-2">•</span>
                        {rec}
                      </p>
                    ))}
                  </div>
                  {alert.impact && (
                    <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        <strong>Impact:</strong> {alert.impact.severity} - {alert.impact.areas.join(', ')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Task Predictions */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <Clock className="h-6 w-6 text-blue-500 mr-2" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Task Predictions</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                AI-powered task completion forecasts
              </p>
            </div>
          </div>
          {predictions.length > 0 && !predictionsLoading && !predictionsError && (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {predictions.length} tasks analyzed
            </div>
          )}
        </div>
        <div className="space-y-4">
          {predictionsLoading ? (
            <div className="flex justify-center items-center h-32">
              <LoadingSpinner />
            </div>
          ) : predictionsError ? (
            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 text-red-600 dark:text-red-400">
              <div className="flex items-center">
                <XCircle className="h-5 w-5 mr-2" />
                {predictionsError}
              </div>
              <button 
                onClick={handleRefresh} 
                className="mt-2 text-sm text-red-600 dark:text-red-400 hover:text-red-500 flex items-center"
              >
                <RefreshCcw className="h-4 w-4 mr-1" />
                Try again
              </button>
            </div>
          ) : predictions.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 dark:text-gray-400">No active tasks to predict</p>
            </div>
          ) : (
            predictions.map(pred => (
              <div key={pred.progressId} className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="flex justify-between items-start">
                  <div className="flex-grow">
                    <h3 className="font-medium text-gray-900 dark:text-white">{pred.stepTitle}</h3>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                        pred.currentStatus === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                        pred.currentStatus === 'Blocked' ? 'bg-red-100 text-red-800' :
                        pred.currentStatus === 'Review' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {pred.currentStatus}
                      </span>
                      <span className="text-sm text-gray-500">
                        Completion: {pred.metrics.completion}%
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      pred.risk.score >= 70 ? 'bg-red-100 text-red-800' :
                      pred.risk.score >= 40 ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      Risk Score: {pred.risk.score}%
                    </span>
                    <div className="mt-1 text-xs text-gray-500">
                      Confidence: {pred.confidence.score}%
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-sm flex items-center text-gray-600">
                      <Clock className="h-4 w-4 mr-1" />
                      Due: {new Date(pred.timeline.dueDate).toLocaleDateString()}
                    </p>
                    <p className="text-sm flex items-center text-gray-600">
                      <TrendingUp className="h-4 w-4 mr-1" />
                      Predicted: {new Date(pred.timeline.predictedCompletion).toLocaleDateString()}
                    </p>
                    <p className="text-sm flex items-center text-gray-600">
                      {pred.timeline.buffer >= 0 ? 
                        <CheckCircle2 className="h-4 w-4 mr-1 text-green-500" /> :
                        <XCircle className="h-4 w-4 mr-1 text-red-500" />
                      }
                      Buffer: {Math.abs(pred.timeline.buffer)} days {pred.timeline.buffer >= 0 ? 'ahead' : 'behind'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm flex items-center text-gray-600">
                      <AlertTriangle className={`h-4 w-4 mr-1 ${
                        pred.delayProbability > 70 ? 'text-red-500' :
                        pred.delayProbability > 30 ? 'text-yellow-500' :
                        'text-green-500'
                      }`} />
                      Delay Risk: {pred.delayProbability}%
                    </p>
                    <p className="text-sm flex items-center text-gray-600">
                      <BarChart3 className="h-4 w-4 mr-1" />
                      Quality Score: {pred.metrics.quality}%
                    </p>
                    <p className="text-sm flex items-center text-gray-600">
                      <TrendingUp className="h-4 w-4 mr-1" />
                      Velocity: {pred.metrics.velocity} tasks/week
                    </p>
                  </div>
                </div>

                {pred.recommendations && pred.recommendations.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Recommendations</h4>
                    <div className="space-y-1">
                      {pred.recommendations.map((rec, i) => (
                        <p key={i} className="text-sm text-gray-600 dark:text-gray-400 flex items-start">
                          <span className="text-blue-500 mr-2">•</span>
                          {rec}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Department Insights */}
      <div className="card">
        <div className="flex items-center mb-4">
          <TrendingUp className="h-6 w-6 text-green-500 mr-2" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Department Insights</h2>
        </div>
        <div className="space-y-4">
          {analyticsLoading ? (
            <InsightsSkeleton />
          ) : analyticsError ? (
            <div className="text-red-600 dark:text-red-400">{analyticsError}</div>
          ) : analytics.departmentPerformance && analytics.departmentPerformance.length > 0 ? (
            analytics.departmentPerformance.map((dept) => (
              <div key={dept.department} className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{dept.department}</h3>
                    <div className="mt-1 flex space-x-4">
                      <span className="text-sm text-gray-600">
                        Employees: {dept.metrics.totalEmployees}
                      </span>
                      <span className="text-sm text-gray-600">
                        Active: {dept.metrics.activeOnboarding}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
                      Completion Rate: {Math.round(dept.metrics.completionRate)}%
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                      Performance Metrics
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Risk Score</span>
                        <span className="text-sm font-medium">{dept.metrics.avgRiskScore}%</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Efficiency</span>
                        <span className="text-sm font-medium">{dept.metrics.efficiency}%</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Quality</span>
                        <span className="text-sm font-medium">{dept.metrics.qualityScore}%</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                      Benchmarks
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Industry Avg</span>
                        <span className="text-sm font-medium">{dept.benchmarks.industryAvg}%</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Company Avg</span>
                        <span className="text-sm font-medium">{dept.benchmarks.companyAvg}%</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Best Score</span>
                        <span className="text-sm font-medium">{dept.benchmarks.historicalBest}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {dept.insights && dept.insights.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                      Key Findings
                    </div>
                    <div className="space-y-1">
                      {dept.insights.map((insight, idx) => (
                        <p key={idx} className="text-sm text-gray-600">• {insight}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-gray-600 dark:text-gray-400">No department data available</p>
          )}
        </div>
      </div>

      {/* Generated Insights */}
      <div className="card">
        <div className="flex items-center mb-4">
          <BarChart3 className="h-6 w-6 text-purple-500 mr-2" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Key Insights</h2>
        </div>
        <div className="space-y-4">
          {insightsLoading ? (
            <InsightsSkeleton />
          ) : insightsError ? (
            <div className="text-red-600 dark:text-red-400">{insightsError}</div>
          ) : insights.insights && insights.insights.length > 0 ? (
            insights.insights.map((insight, index) => (
              <div key={index} className={`p-4 rounded-lg ${
                insight.type === 'positive' ? 'bg-green-50 dark:bg-green-900/20' :
                insight.type === 'warning' ? 'bg-yellow-50 dark:bg-yellow-900/20' :
                'bg-blue-50 dark:bg-blue-900/20'
              }`}>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{insight.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{insight.description}</p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      insight.type === 'positive' ? 'bg-green-100 text-green-800' :
                      insight.type === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {Math.round(insight.confidence)}% confidence
                    </span>
                  </div>
                </div>
                
                {insight.actionItems && insight.actionItems.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                    <div className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                      Recommended Actions
                    </div>
                    <div className="space-y-1">
                      {insight.actionItems.map((action, idx) => (
                        <p key={idx} className="text-sm text-gray-600 flex items-start">
                          <span className="text-purple-500 mr-2">•</span>
                          {action}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-gray-600 dark:text-gray-400">No insights available</p>
          )}
        </div>
      </div>
    </div>
  );
};

// Error Fallback Component
const ErrorFallback = ({ error, resetErrorBoundary }) => (
  <div className="text-center py-12">
    <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-6 mx-auto max-w-2xl">
      <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
      <h2 className="text-lg font-semibold text-red-800 dark:text-red-200 mb-2">
        Something went wrong
      </h2>
      <p className="text-red-600 dark:text-red-400 mb-4">
        {error.message || 'An unexpected error occurred while loading ML insights'}
      </p>
      <button
        onClick={resetErrorBoundary}
        className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
      >
        <RefreshCcw className="h-4 w-4 mr-2" />
        Try again
      </button>
    </div>
  </div>
);

// Wrap the component with error boundary
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} resetErrorBoundary={() => {
        this.setState({ hasError: false, error: null });
        window.location.reload();
      }} />;
    }

    return this.props.children;
  }
}

const MLInsightsWithErrorBoundary = (props) => (
  <ErrorBoundary>
    <MLInsights {...props} />
  </ErrorBoundary>
);

export default MLInsightsWithErrorBoundary;


// Shared skeleton loader
const CardSkeleton = ({ count = 3, variant = 'default' }) => {
  const getBackgroundColor = () => {
    switch (variant) {
      case 'risk':
        return 'bg-red-50 dark:bg-red-900/20';
      case 'prediction':
        return 'bg-blue-50 dark:bg-blue-900/20';
      case 'department':
        return 'bg-green-50 dark:bg-green-900/20';
      default:
        return 'bg-gray-50 dark:bg-gray-800';
    }
  };

  return (
    <div className="space-y-4 animate-pulse">
      {[...Array(count)].map((_, index) => (
        <div key={index} className={`p-6 rounded-lg ${getBackgroundColor()}`}>
          <div className="flex justify-between items-start">
            <div className="space-y-3 flex-1">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
            </div>
            <div className="w-20 h-8 bg-gray-200 dark:bg-gray-700 rounded" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
            </div>
            <div className="space-y-2">
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const RiskAlertsSkeleton = () => <CardSkeleton count={3} variant="risk" />;
const PredictionsSkeleton = () => <CardSkeleton count={3} variant="prediction" />;
const DepartmentSkeleton = () => <CardSkeleton count={3} variant="department" />;

// Insights skeleton (used for both Department and Key Insights)
const InsightsSkeleton = () => <CardSkeleton count={3} variant="default" />;

// Mock data for alerts (for development/testing)
const mockAlerts = {
  alerts: [
    {
      id: '1',
      type: 'high_risk',
      task: {
        title: 'Task 1',
        description: 'Description for task 1',
        progress: 20
      },
      user: {
        name: 'John Doe',
        department: 'Sales',
        performance: 75
      },
      riskScore: 85,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Due tomorrow
      recommendations: ['Increase resources', 'Prioritize task'],
      impact: {
        severity: 'high',
        areas: ['Revenue', 'Customer Satisfaction']
      },
      trends: {
        performance: 'declining',
        lastUpdated: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last updated a week ago
      }
    },
    {
      id: '2',
      type: 'medium_risk',
      task: {
        title: 'Task 2',
        description: 'Description for task 2',
        progress: 50
      },
      user: {
        name: 'Jane Smith',
        department: 'Marketing',
        performance: 60
      },
      riskScore: 65,
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // Due in 3 days
      recommendations: ['Monitor closely', 'Prepare contingency plan'],
      impact: {
        severity: 'medium',
        areas: ['Brand Reputation']
      },
      trends: {
        performance: 'stable',
        lastUpdated: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) // Last updated 3 days ago
      }
    },
    {
      id: '3',
      type: 'low_risk',
      task: {
        title: 'Task 3',
        description: 'Description for task 3',
        progress: 80
      },
      user: {
        name: 'Alice Johnson',
        department: 'Development',
        performance: 90
      },
      riskScore: 30,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Due in a week
      recommendations: ['Continue monitoring'],
      impact: {
        severity: 'low',
        areas: ['Operational Efficiency']
      },
      trends: {
        performance: 'improving',
        lastUpdated: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // Last updated a day ago
      }
    }
  ]
};

// Mock data for predictions (for development/testing)
const mockPredictions = {
  predictions: [
    {
      progressId: '1',
      stepTitle: 'Technical Setup',
      currentStatus: 'In Progress',
      metrics: {
        completion: 75,
        quality: 85,
        velocity: 3.5
      },
      risk: {
        score: 25,
        factors: ['Past performance', 'Task complexity'],
        trend: 'decreasing'
      },
      timeline: {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        predictedCompletion: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        buffer: 4
      },
      confidence: {
        score: 85,
        factors: ['Historical data', 'Task similarity']
      },
      delayProbability: 20,
      recommendations: [
        'Continue current pace',
        'Document progress for handover'
      ]
    }
  ],
  metadata: {
    lastUpdated: new Date(),
    dataPoints: 150,
    modelVersion: '2.0.0'
  }
}

// Mock data for analytics (for development/testing)
const mockAnalytics = {
  departmentPerformance: [
    {
      department: 'Engineering',
      metrics: {
        completionRate: 85,
        avgRiskScore: 25,
        efficiency: 90,
        qualityScore: 88
      },
      trends: {
        weekly: {
          completion: [80, 82, 85, 87, 85],
          risk: [30, 28, 25, 25, 25]
        },
        monthly: {
          improvement: 5,
          riskChange: -5
        }
      },
      benchmarks: {
        industryAvg: 75,
        companyAvg: 80,
        historicalBest: 92
      },
      insights: [
        'Consistent improvement in completion rates',
        'Risk levels trending downward',
        'Above company average performance'
      ]
    }
  ],
  insights: [
    {
      title: 'Improved Team Velocity',
      description: 'Team velocity has increased by 15% over the last month',
      type: 'positive',
      confidence: 90,
      impact: 'High positive impact on project timelines',
      actionItems: [
        'Share best practices with other teams',
        'Document process improvements',
        'Consider team recognition'
      ]
    }
  ]
}
