import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  FileText,
  Download,
  Calendar,
  Users,
  BarChart3,
  Plus,
  Eye,
  Trash2
} from 'lucide-react';

const Reports = () => {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/reports/history');
      setReports(response.data.reports);
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateReport = async (type, filters = {}) => {
    try {
      setGeneratingReport(true);
      const response = await axios.post(`/api/reports/${type}`, { filters });
      
      if (response.data.reportId) {
        // Generate PDF
        const pdfResponse = await axios.post(`/api/reports/pdf/${response.data.reportId}`, {}, {
          responseType: 'blob'
        });
        
        // Download the PDF
        const url = window.URL.createObjectURL(new Blob([pdfResponse.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `onboarding-report-${Date.now()}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
      
      setShowGenerateModal(false);
      fetchReports();
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setGeneratingReport(false);
    }
  };

  const deleteReport = async (reportId) => {
    if (!window.confirm('Are you sure you want to delete this report?')) {
      return;
    }
    
    try {
      await axios.delete(`/api/reports/${reportId}`);
      fetchReports();
    } catch (error) {
      console.error('Error deleting report:', error);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Reports
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Generate and download onboarding reports
          </p>
        </div>
        
        <button
          onClick={() => setShowGenerateModal(true)}
          className="btn btn-primary flex items-center"
        >
          <Plus className="h-4 w-4 mr-2" />
          Generate Report
        </button>
      </div>

      {/* Report Types */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
             onClick={() => generateReport('onboarding-summary')}>
          <div className="flex items-center">
            <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="ml-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Onboarding Summary
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Overview of all onboarding activities
              </p>
            </div>
          </div>
        </div>

        <div className="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
             onClick={() => generateReport('department-performance')}>
          <div className="flex items-center">
            <div className="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
              <BarChart3 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <div className="ml-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Department Performance
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Performance metrics by department
              </p>
            </div>
          </div>
        </div>

        <div className="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
             onClick={() => generateReport('ml-insights')}>
          <div className="flex items-center">
            <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-lg">
              <FileText className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
            <div className="ml-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                ML Insights
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                AI predictions and risk analysis
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Reports */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
          Recent Reports
        </h3>
        
        {reports.length > 0 ? (
          <div className="space-y-4">
            {reports.map((report) => (
              <div key={report._id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="p-2 bg-primary-100 dark:bg-primary-900 rounded-lg">
                    <FileText className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white">
                      {report.title}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Generated by {report.generatedBy.firstName} {report.generatedBy.lastName}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(report.createdAt)}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  {report.isGenerated && (
                    <button
                      onClick={() => {
                        // Download existing report
                        window.open(`/api/reports/pdf/${report._id}`, '_blank');
                      }}
                      className="btn btn-secondary flex items-center"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </button>
                  )}
                  
                  <button
                    onClick={() => deleteReport(report._id)}
                    className="btn btn-danger flex items-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No reports yet
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Generate your first report to get started
            </p>
          </div>
        )}
      </div>

      {/* Generate Report Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Generate New Report
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="label">Report Type</label>
                <select className="input">
                  <option value="onboarding-summary">Onboarding Summary</option>
                  <option value="department-performance">Department Performance</option>
                  <option value="ml-insights">ML Insights</option>
                </select>
              </div>
              
              <div>
                <label className="label">Date Range (Optional)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" className="input" />
                  <input type="date" className="input" />
                </div>
              </div>
            </div>
            
            <div className="flex space-x-4 mt-6">
              <button
                onClick={() => setShowGenerateModal(false)}
                className="flex-1 btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => generateReport('onboarding-summary')}
                disabled={generatingReport}
                className="flex-1 btn btn-primary flex items-center justify-center"
              >
                {generatingReport ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Generate
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;
