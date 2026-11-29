import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { Lock, User as UserIcon, ShieldAlert } from 'lucide-react';

export const Login: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // If user is already authenticated, redirect directly to dashboard
  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please fill in both username and password.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await axios.post('/api/auth/login', { username, password });
      login(res.data.token, res.data.user);
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (role: 'admin' | 'employee') => {
    if (role === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('employee');
      setPassword('emp123');
    }
  };

  return (
    <div className="h-screen w-screen max-h-screen overflow-y-auto sm:overflow-hidden bg-hex-pattern flex items-center justify-center p-3 sm:p-4 relative transition-colors duration-150">
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm sm:max-w-md bg-cmc-card border border-cmc-border rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden p-5 sm:p-7 space-y-4 sm:space-y-5 transition-colors duration-150 my-auto">
        <div className="flex flex-col items-center text-center space-y-2">
          <Logo size="lg" layout="vertical" showSubtext={true} />
          <h2 className="text-lg sm:text-xl font-bold text-cmc-text tracking-tight pt-0.5">
            Sign In to CRM
          </h2>
          <p className="text-[11px] sm:text-xs text-cmc-muted">
            Shop Management Portal • Wafi Plaza, Ratlam
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-cmc-text mb-1">
              Username
            </label>
            <div className="relative">
              <UserIcon className="absolute left-3.5 top-2.5 w-4 h-4 text-cmc-muted" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl py-2 pl-10 pr-4 text-sm text-cmc-text placeholder-cmc-muted focus:outline-none focus:border-cmc-red focus:ring-1 focus:ring-cmc-red transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-cmc-text mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-2.5 w-4 h-4 text-cmc-muted" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl py-2 pl-10 pr-4 text-sm text-cmc-text placeholder-cmc-muted focus:outline-none focus:border-cmc-red focus:ring-1 focus:ring-cmc-red transition-all"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-cmc-red hover:bg-cmc-red-hover text-white font-bold py-2.5 rounded-xl shadow-md shadow-cmc-red/20 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        {/* Quick Demo Credentials Buttons */}
        <div className="pt-3 border-t border-cmc-border">
          <div className="text-[10px] text-center text-cmc-muted font-medium mb-1.5 uppercase tracking-wider">
            Quick Test Accounts:
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDemoCredentials('admin')}
              className="px-2.5 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-600 dark:text-purple-300 hover:bg-purple-500/20 text-xs font-semibold transition-all"
            >
              Admin Demo
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('employee')}
              className="px-2.5 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-300 hover:bg-blue-500/20 text-xs font-semibold transition-all"
            >
              Employee Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
