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
  TrendingUp,
  Package,
  AlertTriangle,
  Plus,
  Users,
  Search,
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
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-cmc-charcoal via-cmc-card to-cmc-charcoal p-6 rounded-2xl border border-cmc-border">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            Welcome, <span className="text-cmc-red">{user?.name}</span> 👋
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Shop Operations Overview • Asia/Kolkata Business Time ({counts?.date || new Date().toISOString().split('T')[0]})
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/repairs?action=new"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Repair Job</span>
          </Link>
          <Link
            to="/customers?action=new"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-card border border-cmc-border hover:bg-cmc-border text-white text-xs font-semibold transition-all"
          >
            <Users className="w-4 h-4" />
            <span>Add Customer</span>
          </Link>
        </div>
      </div>

      {/* Operational Cards Grid (Visible to both Admin & Employee) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-cmc-muted">Mobiles Received Today</div>
            <div className="text-2xl font-black text-white mt-1">{counts?.receivedToday ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-blue-950/50 text-blue-400 border border-blue-800/40">
            <Wrench className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-cmc-muted">Mobiles Completed Today</div>
            <div className="text-2xl font-black text-emerald-400 mt-1">{counts?.completedToday ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-950/50 text-emerald-400 border border-emerald-800/40">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-cmc-muted">In Progress Repairs</div>
            <div className="text-2xl font-black text-amber-400 mt-1">{counts?.inProgress ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-amber-950/50 text-amber-400 border border-amber-800/40">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-cmc-muted">Not Started Jobs</div>
            <div className="text-2xl font-black text-gray-300 mt-1">{counts?.notStarted ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-gray-800/60 text-gray-400 border border-gray-700/60">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ADMIN ONLY FINANCIAL CARDS SECTION */}
      {isAdmin && financials && (
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
            <IndianRupee className="w-4 h-4" />
            <span>Financial Insights (Admin Only)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-purple-950/40 to-cmc-card border border-purple-800/50">
              <div className="text-xs font-medium text-purple-300">Today's Collections</div>
              <div className="text-2xl font-black text-white mt-1">₹{Number(financials.todayCollection).toFixed(2)}</div>
              <div className="text-[10px] text-purple-400 mt-1">Cash & UPI Received</div>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-950/40 to-cmc-card border border-blue-800/50">
              <div className="text-xs font-medium text-blue-300">Today's Invoiced Revenue</div>
              <div className="text-2xl font-black text-white mt-1">₹{Number(financials.todayInvoiced).toFixed(2)}</div>
              <div className="text-[10px] text-blue-400 mt-1">Total Billing Generated</div>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-950/40 to-cmc-card border border-rose-800/50">
              <div className="text-xs font-medium text-rose-300">Outstanding Balance</div>
              <div className="text-2xl font-black text-rose-400 mt-1">₹{Number(financials.totalReceivables).toFixed(2)}</div>
              <div className="text-[10px] text-rose-400/80 mt-1">Uncollected Receivables</div>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-950/40 to-cmc-card border border-emerald-800/50">
              <div className="text-xs font-medium text-emerald-300">Estimated Profit (Month)</div>
              <div className="text-2xl font-black text-emerald-400 mt-1">₹{Number(financials.estimatedProfit).toFixed(2)}</div>
              <div className="text-[10px] text-emerald-400/80 mt-1">Collections minus Expenses</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Recent Jobs & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Repair Jobs (2 Columns) */}
        <div className="lg:col-span-2 bg-cmc-card border border-cmc-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-cmc-red" />
              <span>Recent Repair Jobs</span>
            </h3>
            <Link to="/repairs" className="text-xs font-semibold text-cmc-red hover:underline">
              View All Repairs →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border">
                <tr>
                  <th className="p-3">Job ID</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Device</th>
                  <th className="p-3">Problem</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cmc-border/60">
                {recentJobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-cmc-muted">
                      No repair jobs found. Click "New Repair Job" to create one.
                    </td>
                  </tr>
                ) : (
                  recentJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-cmc-card-hover transition-colors">
                      <td className="p-3 font-mono font-bold text-white">
                        <Link to={`/repairs?id=${job.id}`} className="hover:text-cmc-red">
                          {job.id}
                        </Link>
                      </td>
                      <td className="p-3 text-gray-200">
                        <div className="font-semibold">{job.customer_name}</div>
                        <div className="text-[10px] text-cmc-muted">{job.customer_phone}</div>
                      </td>
                      <td className="p-3 text-gray-300">{job.brand} {job.model}</td>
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
        <div className="bg-cmc-card border border-cmc-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              <span>Low Stock Alerts</span>
            </h3>
            <Link to="/inventory" className="text-xs font-semibold text-amber-400 hover:underline">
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
                  className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/40 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-gray-200">{item.name}</div>
                    <div className="text-[10px] text-cmc-muted">{item.category}</div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-amber-400 text-sm">{item.quantity} units left</span>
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
