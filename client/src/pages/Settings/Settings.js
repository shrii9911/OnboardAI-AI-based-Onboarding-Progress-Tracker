import React from 'react';

const Settings = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Settings
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Manage your account settings and preferences
        </p>
      </div>
      
      <div className="card">
        <p className="text-gray-600 dark:text-gray-400">
          This page will contain user settings, notification preferences, and account management options.
        </p>
      </div>
    </div>
  );
};

export default Settings;
