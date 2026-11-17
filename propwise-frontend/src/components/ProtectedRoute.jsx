import React, { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, isLoading } = useContext(AuthContext);

  // While checking localStorage, show a loading state so we don't accidentally redirect
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <span className="text-gray-500 font-medium">Loading workspace...</span>
      </div>
    );
  }

  // If there is no user logged in, send them straight back to the login page
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If they are logged in, render the page they asked for!
  return children;
}