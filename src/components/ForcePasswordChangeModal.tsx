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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-md bg-cmc-card border border-rose-800/80 rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="p-3 rounded-full bg-rose-950/80 border border-rose-800 text-rose-400">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">
            Mandatory Password Change Required
          </h3>
          <p className="text-xs text-cmc-muted">
            For production security, default account passwords (<code className="text-rose-300">admin123</code> / <code className="text-rose-300">emp123</code>) are disabled. You must set a secure password before continuing.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs">
            {error}
          </div>
        )}

        {success ? (
          <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs text-center flex flex-col items-center gap-2">
            <CheckCircle className="w-6 h-6 text-emerald-400" />
            <span className="font-bold">Password changed successfully! Reloading session...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                Current Initial Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter admin123 or emp123"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                New Secure Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
                required
              />
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={logout}
                className="text-xs text-cmc-muted hover:text-white underline"
              >
                Log Out
              </button>

              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold shadow-lg shadow-cmc-red/20 disabled:opacity-50"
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
