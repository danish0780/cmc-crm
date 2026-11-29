import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { 
  Settings as SettingsIcon, 
  Store, 
  Users, 
  Database, 
  Save, 
  Upload, 
  Download, 
  UserPlus,
  AlertCircle,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { User } from '../types';

export const Settings: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Employee creation form modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'ADMIN' | 'EMPLOYEE'>('EMPLOYEE');
  const [userError, setUserError] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Backup file state
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);

  useEffect(() => {
    loadSettingsData();
  }, [isAdmin]);

  const loadSettingsData = async () => {
    setLoading(true);
    setFeedbackMessage(null);

    try {
      const settingsRes = await axios.get('/api/settings');
      if (settingsRes.data && typeof settingsRes.data === 'object') {
        setSettings(settingsRes.data);
      }
    } catch (err: any) {
      console.error('Failed to load settings:', err);
      setFeedbackMessage({
        type: 'error',
        text: 'Unable to load shop configuration from server. Defaults are displayed.',
      });
    }

    if (isAdmin) {
      try {
        const usersRes = await axios.get('/api/auth/employees');
        if (Array.isArray(usersRes.data)) {
          setEmployees(usersRes.data);
        }
      } catch (err: any) {
        console.error('Failed to load employees list:', err);
      }
    }

    setLoading(false);
  };

  const handleSettingChange = (key: string, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    setSaving(true);
    setFeedbackMessage(null);

    try {
      await axios.put('/api/settings', settings);
      setFeedbackMessage({ type: 'success', text: 'Store settings saved successfully.' });
      setTimeout(() => setFeedbackMessage(null), 4000);
    } catch (err: any) {
      console.error('Failed to save settings:', err);
      setFeedbackMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to update store settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    setUserError('');
    setCreatingUser(true);

    try {
      await axios.post('/api/auth/employees', {
        username: newUsername.trim(),
        name: newName.trim(),
        password: newPassword,
        role: newRole,
      });

      setShowUserModal(false);
      setNewUsername('');
      setNewName('');
      setNewPassword('');
      setNewRole('EMPLOYEE');

      // Refresh employee list
      const usersRes = await axios.get('/api/auth/employees');
      if (Array.isArray(usersRes.data)) {
        setEmployees(usersRes.data);
      }

      setFeedbackMessage({ type: 'success', text: `Staff account "${newUsername}" created successfully.` });
      setTimeout(() => setFeedbackMessage(null), 4000);
    } catch (err: any) {
      setUserError(err.response?.data?.error || 'Failed to create staff account.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (!isAdmin) return;

    try {
      const res = await axios.get('/api/backups/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `CMC_Backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Backup download failed:', err);
      setFeedbackMessage({ type: 'error', text: 'Failed to generate database backup.' });
    }
  };

  const handleRestoreBackup = async () => {
    if (!backupFile || !isAdmin) return;

    if (!window.confirm('WARNING: Restoring will overwrite existing data. Are you sure you wish to continue?')) {
      return;
    }

    setRestoringBackup(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        await axios.post('/api/backups/restore', json);
        alert('Database restored successfully! Reloading application...');
        window.location.reload();
      } catch (err: any) {
        alert('Restore failed: ' + (err.response?.data?.error || err.message));
        setRestoringBackup(false);
      }
    };
    reader.onerror = () => {
      alert('Failed to read the selected backup file.');
      setRestoringBackup(false);
    };
    reader.readAsText(backupFile);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[350px] space-y-3">
        <RefreshCw className="w-6 h-6 text-cmc-red animate-spin" />
        <span className="text-xs text-cmc-muted font-medium">Loading store configuration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-black tracking-tight text-cmc-text flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-cmc-red" />
            <span>Store Configuration & Management</span>
          </h2>
          <p className="text-xs text-cmc-muted mt-1">
            Store profile, billing details, staff access management, and system backups.
          </p>
        </div>

        <button
          onClick={loadSettingsData}
          className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cmc-card border border-cmc-border text-xs text-cmc-text hover:border-cmc-red transition-all shadow-sm"
          title="Reload configuration"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cmc-red" />
          <span>Refresh</span>
        </button>
      </div>

      {feedbackMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-200'
          }`}
        >
          {feedbackMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
          )}
          <span className="font-medium">{feedbackMessage.text}</span>
        </div>
      )}

      {/* Main Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Store Profile & Invoicing Details Form */}
        <form onSubmit={handleSaveSettings} className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-cmc-text flex items-center gap-2">
              <Store className="w-4 h-4 text-cmc-red" />
              <span>Store Profile & Invoicing Details</span>
            </h3>

            {isAdmin && (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold">
                Admin Editable
              </span>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="cmc-label">Store Display Name</label>
              <input
                type="text"
                value={settings.shop_name ?? 'CMC Complete Mobile Care'}
                disabled={!isAdmin || saving}
                onChange={(e) => handleSettingChange('shop_name', e.target.value)}
                className="cmc-input disabled:opacity-50"
                required
              />
            </div>

            <div>
              <label className="cmc-label">Shop Address Line</label>
              <input
                type="text"
                value={settings.shop_address ?? 'Shop No. 12, Wafi Plaza, Near Tower, Ratlam (M.P.)'}
                disabled={!isAdmin || saving}
                onChange={(e) => handleSettingChange('shop_address', e.target.value)}
                className="cmc-input disabled:opacity-50"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="cmc-label">Primary Contact Phone</label>
                <input
                  type="text"
                  value={settings.shop_phone ?? '70004 17142'}
                  disabled={!isAdmin || saving}
                  onChange={(e) => handleSettingChange('shop_phone', e.target.value)}
                  className="cmc-input font-mono disabled:opacity-50"
                  required
                />
              </div>

              <div>
                <label className="cmc-label">WhatsApp Support Phone</label>
                <input
                  type="text"
                  value={settings.shop_whatsapp ?? '70004 17142'}
                  disabled={!isAdmin || saving}
                  onChange={(e) => handleSettingChange('shop_whatsapp', e.target.value)}
                  className="cmc-input font-mono disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label className="cmc-label">Statutory Terms & Disclaimer (Invoices / Job Cards)</label>
              <textarea
                rows={3}
                value={settings.terms_conditions ?? '1. Accessories left with device are acknowledged.\n2. CMC is not responsible for data loss during repair.\n3. Physical and liquid damage voids warranty immediately.'}
                disabled={!isAdmin || saving}
                onChange={(e) => handleSettingChange('terms_conditions', e.target.value)}
                className="cmc-input disabled:opacity-50 resize-none font-sans h-20"
              />
            </div>

            {isAdmin && (
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold transition-all shadow-md shadow-cmc-red/20 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving Settings...' : 'Save Store Details'}</span>
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Database Backup & Disaster Recovery (Admin Only) */}
        <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-cmc-text flex items-center gap-2">
              <Database className="w-4 h-4 text-cmc-red" />
              <span>Database Backups & Recovery</span>
            </h3>

            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-700 dark:text-purple-300 font-semibold">
              Security Tool
            </span>
          </div>

          <p className="text-xs text-cmc-muted leading-relaxed">
            Export full encrypted JSON snapshots of all customer profiles, repair histories, inventory levels, and financial records. Keep offsite physical backups.
          </p>

          {isAdmin ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-card border border-cmc-border hover:border-emerald-600 text-cmc-text text-xs font-bold transition-all shadow-sm"
              >
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Export System Backup (.json)</span>
              </button>

              <div className="pt-3 border-t border-cmc-border space-y-2">
                <label className="block text-xs font-semibold text-rose-600 dark:text-rose-400">Restore System from JSON Backup</label>
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => e.target.files && setBackupFile(e.target.files[0])}
                  disabled={restoringBackup}
                  className="w-full text-xs text-cmc-muted file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-cmc-card file:border file:border-cmc-border file:text-cmc-text"
                />
                <button
                  type="button"
                  onClick={handleRestoreBackup}
                  disabled={!backupFile || restoringBackup}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-600 hover:text-white text-xs font-bold disabled:opacity-40 transition-all"
                >
                  <Upload className="w-4 h-4" />
                  <span>{restoringBackup ? 'Restoring Database...' : 'Restore Backup File'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-cmc-card border border-cmc-border text-xs text-cmc-muted">
              Database export and restore operations require Administrator security privileges.
            </div>
          )}
        </div>
      </div>

      {/* Staff Accounts Management Table (Admin Only) */}
      {isAdmin && (
        <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-cmc-text flex items-center gap-2">
                <Users className="w-4 h-4 text-cmc-red" />
                <span>Staff Account Access & Management</span>
              </h3>
              <p className="text-xs text-cmc-muted mt-0.5">
                Manage operational user accounts for counter staff and service technicians.
              </p>
            </div>

            <button
              onClick={() => setShowUserModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold transition-all shadow-md shadow-cmc-red/20"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Staff Account</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-cmc-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-cmc-card border-b border-cmc-border text-cmc-muted uppercase font-bold">
                <tr>
                  <th className="p-3">Username</th>
                  <th className="p-3">Full Name</th>
                  <th className="p-3">Security Role</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cmc-border/60">
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-cmc-muted">
                      No staff accounts found.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-cmc-card-hover transition-colors">
                      <td className="p-3 font-mono font-bold text-cmc-text">{emp.username}</td>
                      <td className="p-3 text-cmc-text font-medium">{emp.name}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            emp.role === 'ADMIN'
                              ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                              : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                          }`}
                        >
                          {emp.role}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Creation Modal */}
      <Modal isOpen={showUserModal} onClose={() => setShowUserModal(false)} title="Create Staff User Account">
        <form onSubmit={handleCreateEmployee} className="space-y-4 text-xs">
          {userError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 font-medium">
              {userError}
            </div>
          )}

          <div>
            <label className="cmc-label">Username <span className="text-cmc-red">*</span></label>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. staff1"
              className="cmc-input font-mono"
              required
              disabled={creatingUser}
            />
          </div>

          <div>
            <label className="cmc-label">Full Name <span className="text-cmc-red">*</span></label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Amit Kumar"
              className="cmc-input"
              required
              disabled={creatingUser}
            />
          </div>

          <div>
            <label className="cmc-label">Password <span className="text-cmc-red">*</span></label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="cmc-input font-mono"
              required
              disabled={creatingUser}
            />
          </div>

          <div>
            <label className="cmc-label">User Role</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as any)}
              disabled={creatingUser}
              className="cmc-input"
            >
              <option value="EMPLOYEE">Employee (Operational Access Only)</option>
              <option value="ADMIN">Admin (Full Financial & System Access)</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-cmc-border">
            <button
              type="button"
              onClick={() => setShowUserModal(false)}
              disabled={creatingUser}
              className="cmc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingUser}
              className="px-5 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold disabled:opacity-50 transition-all shadow-md shadow-cmc-red/20"
            >
              {creatingUser ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
