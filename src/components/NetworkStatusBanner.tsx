import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { WifiOff, AlertTriangle } from 'lucide-react';

export const NetworkStatusBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setServerError(null);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Axios interceptor to catch central cloud API network failures
    const interceptor = axios.interceptors.response.use(
      (response) => {
        if (serverError) setServerError(null);
        return response;
      },
      (error) => {
        if (!error.response && (error.code === 'ERR_NETWORK' || error.message.includes('Network Error'))) {
          setServerError('Central CRM Cloud Backend Unreachable. Please check your internet connection.');
        }
        return Promise.reject(error);
      }
    );

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      axios.interceptors.response.eject(interceptor);
    };
  }, [serverError]);

  if (!isOnline) {
    return (
      <div className="bg-red-600 text-white px-4 py-2 text-xs md:text-sm font-medium flex items-center justify-center gap-2 shadow-md">
        <WifiOff className="w-4 h-4 shrink-0 animate-pulse" />
        <span>Network Disconnected: You are currently offline. Cloud sync is unavailable and changes cannot be saved until connectivity is restored.</span>
      </div>
    );
  }

  if (serverError) {
    return (
      <div className="bg-amber-600 text-white px-4 py-2 text-xs md:text-sm font-medium flex items-center justify-center gap-2 shadow-md">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>{serverError}</span>
        <button
          onClick={() => setServerError(null)}
          className="ml-2 underline text-xs hover:text-amber-100"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return null;
};
