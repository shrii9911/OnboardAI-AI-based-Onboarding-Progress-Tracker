import React from 'react';

const OnboardingSteps = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Onboarding Steps Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Manage and configure onboarding steps for different departments
        </p>
      </div>
      
      <div className="card">
        <p className="text-gray-600 dark:text-gray-400">
          This page will contain the onboarding steps management interface for HR and Admin users.
        </p>
      </div>
    </div>
  );
};

export default OnboardingSteps;
