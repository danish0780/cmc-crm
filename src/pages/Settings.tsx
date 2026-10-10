import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { Settings as SettingsIcon, Store, Shield, Users, Database, Save, Upload, Download, KeyRound, UserPlus } from 'lucide-react';
import { User } from '../types';

export const Settings: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Employee creation form
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'ADMIN' | 'EMPLOYEE'>('EMPLOYEE');
  const [userError, setUserError] = useState('');

  // Backup file
  const [backupFile, setBackupFile] = useState<File | null>(null);

  useEffect(() => {
    fetchSettings();
    if (isAdmin) fetchEmployees();
  }, [isAdmin]);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/settings');
      setSettings(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await axios.get('/api/auth/employees');
      setEmployees(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.put('/api/settings', settings);
      alert('Shop settings updated successfully.');
      fetchSettings();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update settings.');
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');

    try {
      await axios.post('/api/auth/employees', {
        username: newUsername,
        name: newName,
        password: newPassword,
        role: newRole,
      });

      setShowUserModal(false);
      setNewUsername('');
      setNewName('');
      setNewPassword('');
      fetchEmployees();
      alert('User account created successfully.');
    } catch (err: any) {
      setUserError(err.response?.data?.error || 'Failed to create user account.');
    }
  };

  const handleExportBackup = () => {
    window.open('/api/backups/export', '_blank');
  };

  const handleRestoreBackup = async () => {
    if (!backupFile) return;
    if (!window.confirm('WARNING: Restoring a backup will overwrite current database records. Proceed?')) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        await axios.post('/api/backups/restore', json);
        alert('Database restored successfully!');
        window.location.reload();
      } catch (err: any) {
        alert('Restore failed: ' + (err.response?.data?.error || err.message));
      }
    };
    reader.readAsText(backupFile);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-cmc-red" />
          <span>System Settings & Configuration</span>
        </h1>
        <p className="text-xs text-cmc-muted mt-1">
          Shop information, default terms, employee accounts & database backup
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Shop Branding Form (2 Cols) */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Store className="w-4 h-4 text-cmc-red" />
            <span>Shop Profile & Document Defaults</span>
          </h3>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-300 mb-1">Shop Name</label>
                <input
                  type="text"
                  value={settings.shop_name || ''}
                  onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-300 mb-1">Business Phone</label>
                <input
                  type="text"
                  value={settings.shop_phone || ''}
                  onChange={(e) => setSettings({ ...settings, shop_phone: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-300 mb-1">Shop Address</label>
              <input
                type="text"
                value={settings.shop_address || ''}
                onChange={(e) => setSettings({ ...settings, shop_address: e.target.value })}
                disabled={!isAdmin}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-gray-300 mb-1">Business Hours</label>
                <input
                  type="text"
                  value={settings.business_hours || ''}
                  onChange={(e) => setSettings({ ...settings, business_hours: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-300 mb-1">Currency</label>
                <input
                  type="text"
                  value={settings.currency || 'INR'}
                  disabled
                  className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-gray-400"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-300 mb-1">Job ID Prefix</label>
                <input
                  type="text"
                  value={settings.job_id_prefix || 'CMC-2026-'}
                  onChange={(e) => setSettings({ ...settings, job_id_prefix: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-300 mb-1">Default Job Card Terms & Conditions</label>
              <textarea
                value={settings.repair_terms || ''}
                onChange={(e) => setSettings({ ...settings, repair_terms: e.target.value })}
                disabled={!isAdmin}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white h-28"
              />
            </div>

            {isAdmin && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Configuration</span>
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Database Backup & Restore Box (1 Col, Admin Only) */}
        {isAdmin && (
          <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-6">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-purple-400" />
                <span>Backup & Recovery</span>
              </h3>
              <p className="text-xs text-cmc-muted">
                Export portable JSON database dumps or restore previous system backups.
              </p>

              <button
                onClick={handleExportBackup}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-950/60 border border-purple-800/80 text-purple-300 hover:bg-purple-900 text-xs font-bold transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Export Full Backup</span>
              </button>
            </div>

            <div className="pt-4 border-t border-cmc-border space-y-3">
              <h4 className="text-xs font-bold text-white">Restore Database</h4>
              <input
                type="file"
                accept=".json"
                onChange={(e) => e.target.files && setBackupFile(e.target.files[0])}
                className="w-full text-xs text-cmc-muted file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-cmc-charcoal file:text-white"
              />
              <button
                onClick={handleRestoreBackup}
                disabled={!backupFile}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs font-bold disabled:opacity-40"
              >
                <Upload className="w-4 h-4" />
                <span>Restore Backup File</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Admin User Accounts Management Section */}
      {isAdmin && (
        <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cmc-red" />
              <span>Staff Account Management</span>
            </h3>

            <button
              onClick={() => setShowUserModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Account</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase font-bold">
                <tr>
                  <th className="p-3">Username</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cmc-border/60">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-cmc-card-hover">
                    <td className="p-3 font-mono font-bold text-white">{emp.username}</td>
                    <td className="p-3 text-gray-200">{emp.name}</td>
                    <td className="p-3 font-bold text-purple-300">{emp.role}</td>
                    <td className="p-3 font-semibold text-emerald-400">Active</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Creation Modal */}
      <Modal isOpen={showUserModal} onClose={() => setShowUserModal(false)} title="Create Staff User Account">
        <form onSubmit={handleCreateEmployee} className="space-y-4 text-xs">
          {userError && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200">{userError}</div>}

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Username *</label>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. staff1"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Full Name *</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Amit Kumar"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Password *</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">User Role</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as any)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
            >
              <option value="EMPLOYEE">Employee (Operational Access Only)</option>
              <option value="ADMIN">Admin (Full Financial & System Access)</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setShowUserModal(false)}
              className="px-4 py-2 rounded-xl bg-cmc-charcoal border border-cmc-border text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold"
            >
              Create Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
