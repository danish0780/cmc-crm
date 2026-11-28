import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { User } from '../types';
import { isElectron, isCapacitor } from '../utils/platform';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Authoritative production backend URL
const PRODUCTION_BACKEND_URL = 'https://cmc-backend-qwjf.onrender.com';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('cmc_token'));
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Determine API Base URL centrally:
    // 1. Explicit environment override takes precedence if supplied
    // 2. Electron packaged desktop (file: protocol) and Capacitor mobile (capacitor: / ionic:) MUST connect to live production backend
    // 3. Web browsers connect to same-origin or explicit VITE_API_URL
    if (import.meta.env.VITE_API_URL) {
      axios.defaults.baseURL = import.meta.env.VITE_API_URL;
    } else if (
      isElectron() ||
      isCapacitor() ||
      (typeof window !== 'undefined' &&
        (window.location.protocol === 'file:' ||
          window.location.protocol === 'capacitor:' ||
          window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1'))
    ) {
      axios.defaults.baseURL = PRODUCTION_BACKEND_URL;
    }

    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      axios.get('/api/auth/me', {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      })
        .then(res => {
          if (res.data && res.data.user) {
            setUser(res.data.user);
          }
        })
        .catch(() => {
          logout();
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      delete axios.defaults.headers.common['Authorization'];
      setLoading(false);
    }
  }, [token]);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem('cmc_token', newToken);
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('cmc_token');
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
