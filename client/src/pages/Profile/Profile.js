import React from 'react';

const Profile = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Profile
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          View and manage your profile information
        </p>
      </div>
      
      <div className="card">
        <p className="text-gray-600 dark:text-gray-400">
          This page will contain user profile information and editing capabilities.
        </p>
      </div>
    </div>
  );
};

export default Profile;
