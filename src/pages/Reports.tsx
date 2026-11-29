import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { BarChart3, IndianRupee, TrendingUp, DollarSign, ShieldCheck, History } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export const Reports: React.FC = () => {
  const { isAdmin } = useAuth();
  const [financials, setFinancials] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAdmin) {
      fetchReports();
    }
  }, [isAdmin]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const finRes = await axios.get('/api/reports/dashboard-financials');
      setFinancials(finRes.data);

      const auditRes = await axios.get('/api/audit-logs?limit=50');
      setAuditLogs(auditRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin) {
    return <div className="p-8 text-center text-rose-400">Access Denied. Reports are Admin-only.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-cmc-text flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-cmc-red" />
          <span>Financial Reports & Audit Trail (Admin Only)</span>
        </h1>
        <p className="text-xs text-cmc-muted mt-1">
          Real-time collection metrics, invoiced revenue, estimated profit & system audit trail
        </p>
      </div>

      {financials && (
        <>
          {/* Summary Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border shadow-sm">
              <div className="text-xs text-cmc-muted font-medium">Monthly Collections</div>
              <div className="text-2xl font-black text-cmc-text mt-1">₹{Number(financials.monthCollection).toFixed(2)}</div>
            </div>
            <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border shadow-sm">
              <div className="text-xs text-cmc-muted font-medium">Monthly Invoiced</div>
              <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">₹{Number(financials.monthInvoiced).toFixed(2)}</div>
            </div>
            <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border shadow-sm">
              <div className="text-xs text-cmc-muted font-medium">Monthly Expenses</div>
              <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">₹{Number(financials.monthExpenses).toFixed(2)}</div>
            </div>
            <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border shadow-sm">
              <div className="text-xs text-cmc-muted font-medium">Estimated Profit</div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">₹{Number(financials.estimatedProfit).toFixed(2)}</div>
            </div>
          </div>

          {/* Revenue Chart */}
          <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4 shadow-sm">
            <h3 className="text-sm font-bold text-cmc-text flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cmc-red" />
              <span>Daily Collection Trend (Last 7 Days)</span>
            </h3>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={financials.last7DaysTrend || []}>
                  <defs>
                    <linearGradient id="colorCollection" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E30613" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#E30613" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-cmc-border/60" />
                  <XAxis dataKey="date" stroke="currentColor" className="text-cmc-muted" fontSize={11} />
                  <YAxis stroke="currentColor" className="text-cmc-muted" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--cmc-card)', borderColor: 'var(--cmc-border)', color: 'var(--cmc-text)', borderRadius: '0.75rem' }} />
                  <Area type="monotone" dataKey="collection" stroke="#E30613" fillOpacity={1} fill="url(#colorCollection)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* Audit Log Table */}
      <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4 shadow-sm">
        <h3 className="text-sm font-bold text-cmc-text flex items-center gap-2">
          <History className="w-4 h-4 text-purple-500" />
          <span>System Audit Trail</span>
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-card border-b border-cmc-border text-cmc-muted uppercase font-bold">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">User</th>
                <th className="p-3">Action</th>
                <th className="p-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-cmc-card-hover transition-colors">
                  <td className="p-3 font-mono text-cmc-muted">
                    {new Date(log.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 font-semibold text-cmc-text">{log.user_name} ({log.user_role})</td>
                  <td className="p-3 font-mono text-cmc-red font-semibold">{log.action}</td>
                  <td className="p-3 text-cmc-text">{log.details || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
