import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { MessageSquare, RefreshCw, ExternalLink, Send, AlertCircle, CheckCircle } from 'lucide-react';
import { WhatsAppNotification } from '../types';

export const WhatsAppLogs: React.FC = () => {
  const [logs, setLogs] = useState<WhatsAppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/whatsapp/logs');
      setLogs(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenClickToChat = async (notifId: number) => {
    try {
      const res = await axios.get(`/api/whatsapp/click-to-chat/${notifId}`);
      window.open(res.data.waUrl, '_blank');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to open WhatsApp Click-to-Chat.');
    }
  };

  const handleRetry = async (notifId: number) => {
    try {
      await axios.post(`/api/whatsapp/retry/${notifId}`);
      alert('WhatsApp message queued for retry.');
      fetchLogs();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to retry notification.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-cmc-red" />
            <span>WhatsApp Outbox & Automation Logs</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Track automated job cards & completion messages sent via WhatsApp Cloud API or Click-to-Chat
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-cmc-card border border-cmc-border text-xs font-semibold hover:bg-cmc-border text-white transition-all"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh Logs</span>
        </button>
      </div>

      {/* Info Banner on Free WhatsApp Click-to-Chat Fallback */}
      <div className="p-4 rounded-2xl bg-blue-950/40 border border-blue-800/40 text-xs text-blue-200 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-bold text-white block">WhatsApp Zero-Cost Integration Status:</span>
          <p>
            If Meta WhatsApp Cloud API keys are provided in <code className="text-purple-300">.env</code>, background messages are sent automatically. Otherwise, the free zero-cost <strong>WhatsApp Click-to-Chat</strong> fallback opens prefilled bilingual Hindi/English messages with PDF job cards.
          </p>
        </div>
      </div>

      {/* Outbox Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase tracking-wider font-bold">
              <tr>
                <th className="p-4">Event</th>
                <th className="p-4">Job ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-cmc-muted">Loading WhatsApp logs...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-cmc-muted">No WhatsApp notification logs found.</td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-cmc-card-hover transition-colors">
                    <td className="p-4 font-bold text-white">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] ${log.event_type === 'NEW_JOB' ? 'bg-blue-950 text-blue-300 border border-blue-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'}`}>
                        {log.event_type === 'NEW_JOB' ? 'New Job Card' : 'Repair Completed'}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-gray-200 font-bold">{log.repair_job_id}</td>
                    <td className="p-4 text-gray-200">{log.customer_name}</td>
                    <td className="p-4 font-mono text-cmc-muted">{log.phone_number}</td>
                    <td className="p-4 font-semibold">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] border ${
                        log.status === 'SENT' ? 'bg-emerald-950 text-emerald-300 border-emerald-800' :
                        log.status === 'MANUAL_REQUIRED' ? 'bg-amber-950 text-amber-300 border-amber-800' :
                        'bg-rose-950 text-rose-300 border-rose-800'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenClickToChat(log.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs font-semibold text-emerald-300 hover:bg-emerald-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Send WhatsApp</span>
                      </button>

                      <button
                        onClick={() => handleRetry(log.id)}
                        className="p-1 rounded-lg bg-cmc-charcoal border border-cmc-border text-gray-300 hover:text-white"
                        title="Retry Notification"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
