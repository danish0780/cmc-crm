import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/Badge';
import { Link } from 'react-router-dom';
import {
  Wrench,
  CheckCircle2,
  Clock,
  AlertCircle,
  IndianRupee,
  Plus,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { RepairJob } from '../types';

export const Dashboard: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const [counts, setCounts] = useState<any>(null);
  const [financials, setFinancials] = useState<any>(null);
  const [recentJobs, setRecentJobs] = useState<RepairJob[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [isAdmin]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Operational Counts (Available to BOTH Admin & Employee)
      const countsRes = await axios.get('/api/repairs/dashboard-counts');
      setCounts(countsRes.data);

      // 2. Fetch Recent Repair Jobs
      const jobsRes = await axios.get('/api/repairs?limit=6');
      setRecentJobs(jobsRes.data);

      // 3. Fetch Low Stock Alerts
      const stockRes = await axios.get('/api/inventory/low-stock-alerts');
      setLowStock(stockRes.data);

      // 4. Fetch Financial Analytics ONLY IF ADMIN!
      if (isAdmin) {
        const finRes = await axios.get('/api/reports/dashboard-financials');
        setFinancials(finRes.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* Header Banner - Compact on mobile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-cmc-card via-cmc-card to-cmc-card-hover p-3.5 sm:p-5 rounded-2xl border border-cmc-border shadow-sm">
        <div>
          <h1 className="text-lg sm:text-2xl font-black text-cmc-text flex items-center gap-2">
            Welcome, <span className="text-cmc-red">{user?.name}</span> 👋
          </h1>
          <p className="text-[11px] sm:text-xs text-cmc-muted mt-0.5">
            Shop Operations Overview • ({counts?.date || new Date().toISOString().split('T')[0]})
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/repairs"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-md shadow-cmc-red/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Repair Job</span>
          </Link>
          <Link
            to="/customers"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cmc-card border border-cmc-border hover:bg-cmc-card-hover text-cmc-text text-xs font-semibold transition-all"
          >
            <Users className="w-4 h-4" />
            <span>Add Customer</span>
          </Link>
        </div>
      </div>

      {/* Operational Cards Grid (2 columns on mobile, 4 on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="p-3 sm:p-5 rounded-2xl bg-cmc-card border border-cmc-border flex flex-col sm:flex-row sm:items-center justify-between shadow-sm">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-cmc-muted truncate">Received Today</div>
            <div className="text-lg sm:text-2xl font-black text-cmc-text mt-0.5">{counts?.receivedToday ?? 0}</div>
          </div>
          <div className="hidden sm:flex p-3 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20">
            <Wrench className="w-5 h-5" />
          </div>
        </div>

        <div className="p-3 sm:p-5 rounded-2xl bg-cmc-card border border-cmc-border flex flex-col sm:flex-row sm:items-center justify-between shadow-sm">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-cmc-muted truncate">Completed Today</div>
            <div className="text-lg sm:text-2xl font-black text-emerald-500 mt-0.5">{counts?.completedToday ?? 0}</div>
          </div>
          <div className="hidden sm:flex p-3 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-3 sm:p-5 rounded-2xl bg-cmc-card border border-cmc-border flex flex-col sm:flex-row sm:items-center justify-between shadow-sm">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-cmc-muted truncate">In Progress</div>
            <div className="text-lg sm:text-2xl font-black text-amber-500 mt-0.5">{counts?.inProgress ?? 0}</div>
          </div>
          <div className="hidden sm:flex p-3 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-3 sm:p-5 rounded-2xl bg-cmc-card border border-cmc-border flex flex-col sm:flex-row sm:items-center justify-between shadow-sm">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-cmc-muted truncate">Not Started</div>
            <div className="text-lg sm:text-2xl font-black text-cmc-text mt-0.5">{counts?.notStarted ?? 0}</div>
          </div>
          <div className="hidden sm:flex p-3 rounded-xl bg-gray-500/10 text-cmc-muted border border-cmc-border">
            <AlertCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ADMIN ONLY FINANCIAL CARDS SECTION */}
      {isAdmin && financials && (
        <div className="space-y-2.5">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5" />
            <span>Financial Insights (Admin Only)</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="p-3 sm:p-5 rounded-2xl bg-purple-500/10 border border-purple-500/30 shadow-sm">
              <div className="text-[11px] sm:text-xs font-medium text-purple-600 dark:text-purple-400 truncate">Today Collections</div>
              <div className="text-base sm:text-2xl font-black text-cmc-text mt-0.5">₹{Number(financials.todayCollection).toFixed(2)}</div>
              <div className="text-[9px] sm:text-[10px] text-cmc-muted mt-0.5">Cash & UPI</div>
            </div>

            <div className="p-3 sm:p-5 rounded-2xl bg-blue-500/10 border border-blue-500/30 shadow-sm">
              <div className="text-[11px] sm:text-xs font-medium text-blue-600 dark:text-blue-400 truncate">Invoiced Revenue</div>
              <div className="text-base sm:text-2xl font-black text-cmc-text mt-0.5">₹{Number(financials.todayInvoiced).toFixed(2)}</div>
              <div className="text-[9px] sm:text-[10px] text-cmc-muted mt-0.5">Total Invoiced</div>
            </div>

            <div className="p-3 sm:p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 shadow-sm">
              <div className="text-[11px] sm:text-xs font-medium text-rose-600 dark:text-rose-400 truncate">Balance Due</div>
              <div className="text-base sm:text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5">₹{Number(financials.totalReceivables).toFixed(2)}</div>
              <div className="text-[9px] sm:text-[10px] text-cmc-muted mt-0.5">Receivables</div>
            </div>

            <div className="p-3 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-sm">
              <div className="text-[11px] sm:text-xs font-medium text-emerald-600 dark:text-emerald-400 truncate">Est. Profit</div>
              <div className="text-base sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">₹{Number(financials.estimatedProfit).toFixed(2)}</div>
              <div className="text-[9px] sm:text-[10px] text-cmc-muted mt-0.5">Month Net</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Recent Jobs & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Recent Repair Jobs (2 Columns) */}
        <div className="lg:col-span-2 bg-cmc-card border border-cmc-border rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-cmc-text flex items-center gap-2">
              <Wrench className="w-5 h-5 text-cmc-red" />
              <span>Recent Repair Jobs</span>
            </h3>
            <Link to="/repairs" className="text-xs font-semibold text-cmc-red hover:underline">
              View All Repairs →
            </Link>
          </div>

          <div className="overflow-x-auto rounded-xl border border-cmc-border">
            <table className="w-full text-left text-xs min-w-[500px]">
              <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase font-semibold">
                <tr>
                  <th className="p-3">Job ID</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Device</th>
                  <th className="p-3">Problem</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cmc-border">
                {recentJobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-cmc-muted">
                      No repair jobs found. Click "New Repair Job" to create one.
                    </td>
                  </tr>
                ) : (
                  recentJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-cmc-card-hover transition-colors">
                      <td className="p-3 font-mono font-bold text-cmc-text">
                        <Link to={`/repairs?id=${job.id}`} className="hover:text-cmc-red">
                          {job.id}
                        </Link>
                      </td>
                      <td className="p-3 text-cmc-text">
                        <div className="font-semibold">{job.customer_name}</div>
                        <div className="text-[10px] text-cmc-muted">{job.customer_phone}</div>
                      </td>
                      <td className="p-3 text-cmc-muted">{job.brand} {job.model}</td>
                      <td className="p-3 text-cmc-muted max-w-[150px] truncate">{job.reported_problem}</td>
                      <td className="p-3">
                        <StatusBadge status={job.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Inventory Alerts Sidebar (1 Column) */}
        <div className="bg-cmc-card border border-cmc-border rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-cmc-text flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <span>Low Stock Alerts</span>
            </h3>
            <Link to="/inventory" className="text-xs font-semibold text-amber-500 hover:underline">
              Inventory →
            </Link>
          </div>

          <div className="space-y-2.5">
            {lowStock.length === 0 ? (
              <div className="p-6 text-center text-xs text-cmc-muted">
                All spare parts are sufficiently stocked! 👍
              </div>
            ) : (
              lowStock.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-cmc-text">{item.name}</div>
                    <div className="text-[10px] text-cmc-muted">{item.category}</div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-amber-500 text-sm">{item.quantity} units left</span>
                    <div className="text-[10px] text-cmc-muted">Min: {item.min_threshold}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
