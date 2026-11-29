import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, Lock, CheckCircle } from 'lucide-react';

export const ForcePasswordChangeModal: React.FC = () => {
  const { user, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!user || !user.requiresPasswordChange) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (newPassword === 'admin123' || newPassword === 'emp123') {
      setError('You cannot reuse the default initial password.');
      return;
    }

    setLoading(true);

    try {
      await axios.post('/api/auth/change-password', {
        currentPassword,
        newPassword,
      });

      setSuccess(true);
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-md bg-cmc-card border border-rose-500/50 rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="p-3 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-cmc-text">
            Mandatory Password Change Required
          </h3>
          <p className="text-xs text-cmc-muted">
            For production security, default account passwords (<code className="text-rose-500 font-semibold">admin123</code> / <code className="text-rose-500 font-semibold">emp123</code>) are disabled. You must set a secure password before continuing.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-200 text-xs font-medium">
            {error}
          </div>
        )}

        {success ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs text-center flex flex-col items-center gap-2">
            <CheckCircle className="w-6 h-6 text-emerald-500" />
            <span className="font-bold">Password changed successfully! Reloading session...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="cmc-label">
                Current Initial Password <span className="text-cmc-red">*</span>
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter admin123 or emp123"
                className="cmc-input font-mono"
                required
              />
            </div>

            <div>
              <label className="cmc-label">
                New Secure Password <span className="text-cmc-red">*</span>
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="cmc-input font-mono"
                required
              />
            </div>

            <div>
              <label className="cmc-label">
                Confirm New Password <span className="text-cmc-red">*</span>
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="cmc-input font-mono"
                required
              />
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={logout}
                className="text-xs text-cmc-muted hover:text-cmc-text underline transition-colors"
              >
                Log Out
              </button>

              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold shadow-lg shadow-cmc-red/20 disabled:opacity-50 transition-all"
              >
                {loading ? 'Updating...' : 'Set Secure Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
