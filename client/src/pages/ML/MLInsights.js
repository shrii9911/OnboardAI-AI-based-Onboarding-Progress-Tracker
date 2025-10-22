import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { BarChart3, AlertTriangle, Clock, TrendingUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const MLInsights = () => {
  const { user } = useAuth();
  const [predictions, setPredictions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [insights, setInsights] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsError, setInsightsError] = useState(null);
  const [predictionsLoading, setPredictionsLoading] = useState(true);
  const [predictionsError, setPredictionsError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const fetchAlerts = async () => {
      setAlertsLoading(true);
      setAlertsError(null);
      try {
        const alertsRes = await axios.get('/api/ml/risk-alerts');
        if (!cancelled) setAlerts(alertsRes.data.alerts || []);
      } catch (err) {
        console.error('Error fetching risk alerts:', err);
        if (!cancelled) setAlertsError('Failed to load risk alerts');
        toast.error('Failed to load risk alerts');
      } finally {
        if (!cancelled) setAlertsLoading(false);
      }
    };

    const fetchInsights = async () => {
      setInsightsLoading(true);
      setInsightsError(null);
      try {
        const insightsRes = await axios.get('/api/ml/insights');
        if (!cancelled) setInsights(insightsRes.data || {});
      } catch (err) {
        console.error('Error fetching ML insights:', err);
        if (!cancelled) setInsightsError('Failed to load insights');
        toast.error('Failed to load insights');
      } finally {
        if (!cancelled) setInsightsLoading(false);
      }
    };

    const fetchPredictions = async () => {
      setPredictionsLoading(true);
      setPredictionsError(null);
      try {
        if (user && user._id) {
          const predictionsRes = await axios.get(`/api/ml/predictions/${user._id}`);
          if (!cancelled) setPredictions(predictionsRes.data.predictions || []);
        } else {
          if (!cancelled) setPredictions([]);
        }
      } catch (err) {
        console.error('Error fetching predictions:', err);
        if (!cancelled) setPredictionsError('Failed to load predictions');
        toast.error('Failed to load predictions');
      } finally {
        if (!cancelled) setPredictionsLoading(false);
      }
    };

    fetchAlerts();
    fetchInsights();
    fetchPredictions();

    return () => { cancelled = true; };
  }, [user]);

  // Remove page-level gating; handle per-section states instead
  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-500 p-4 rounded-lg bg-red-50 dark:bg-red-900/20">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          ML Insights & Predictions
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          AI-powered insights and predictions for onboarding optimization
        </p>
      </div>

      {/* Risk Alerts */}
      <div className="card">
        <div className="flex items-center mb-4">
          <AlertTriangle className="h-6 w-6 text-red-500 mr-2" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Risk Alerts</h2>
        </div>
        <div className="space-y-4">
          {alertsLoading ? (
            <RiskAlertsSkeleton />
          ) : alertsError ? (
            <div className="text-red-600 dark:text-red-400">{alertsError}</div>
          ) : alerts.length === 0 ? (
            <p className="text-gray-600 dark:text-gray-400">No high-risk tasks detected</p>
          ) : (
            alerts.map(alert => (
              <div key={alert.id} className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{alert.task.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {alert.user.name} - {alert.user.department}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200">
                      Risk Score: {Math.round(alert.riskScore)}%
                    </span>
                  </div>
                </div>
                <div className="mt-2">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Due: {new Date(alert.dueDate).toLocaleDateString()}
                  </p>
                  {alert.recommendations.map((rec, i) => (
                    <p key={i} className="text-sm text-red-600 dark:text-red-400 mt-1">• {rec}</p>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Task Predictions */}
      <div className="card">
        <div className="flex items-center mb-4">
          <Clock className="h-6 w-6 text-blue-500 mr-2" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Task Predictions</h2>
        </div>
        <div className="space-y-4">
          {predictionsLoading ? (
            <PredictionsSkeleton />
          ) : predictionsError ? (
            <div className="text-red-600 dark:text-red-400">{predictionsError}</div>
          ) : predictions.length === 0 ? (
            <p className="text-gray-600 dark:text-gray-400">No active tasks to predict</p>
          ) : (
            predictions.map(pred => (
              <div key={pred.progressId} className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{pred.stepTitle}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Status: {pred.currentStatus}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      pred.isAtRisk ? 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200' : 
                      'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200'
                    }`}>
                      Risk: {pred.riskScore}%
                    </span>
                  </div>
                </div>
                <div className="mt-2">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Due: {new Date(pred.dueDate).toLocaleDateString()}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Predicted Completion: {new Date(pred.predictedCompletionDate).toLocaleDateString()}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Delay Probability: {pred.delayProbability}%
                  </p>
                </div>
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
          {insightsLoading ? (
            <InsightsSkeleton />
          ) : insightsError ? (
            <div className="text-red-600 dark:text-red-400">{insightsError}</div>
          ) : insights.departmentEfficiency && insights.departmentEfficiency.length > 0 ? (
            insights.departmentEfficiency.map((dept) => (
              <div key={dept.department} className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{dept.department}</h3>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
                      Completion Rate: {Math.round(dept.completionRate)}%
                    </span>
                  </div>
                </div>
                <div className="mt-2">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Average Risk Score: {dept.avgRiskScore}%
                  </p>
                </div>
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
                <h3 className="font-medium text-gray-900 dark:text-white">{insight.title}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{insight.description}</p>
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

export default MLInsights;


// Risk Alerts skeleton
const RiskAlertsSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      <div className="mt-3 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
    </div>
    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      <div className="mt-3 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
    </div>
    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      <div className="mt-3 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
    </div>
  </div>
);

// Predictions skeleton
const PredictionsSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      <div className="mt-3 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
    </div>
    <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      <div className="mt-3 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
    </div>
    <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      <div className="mt-3 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
    </div>
  </div>
);

// Insights skeleton (used for both Department and Key Insights)
const InsightsSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="p-4 rounded-lg bg-gray-100 dark:bg-gray-800/40">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/4" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/5" />
    </div>
    <div className="p-4 rounded-lg bg-gray-100 dark:bg-gray-800/40">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/4" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/5" />
    </div>
    <div className="p-4 rounded-lg bg-gray-100 dark:bg-gray-800/40">
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/4" />
      <div className="mt-2 h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/5" />
    </div>
  </div>
);
