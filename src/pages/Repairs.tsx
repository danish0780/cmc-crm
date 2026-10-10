import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badge';
import {
  Wrench,
  Search,
  Plus,
  FileText,
  Printer,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  ChevronRight,
  Phone,
  User,
} from 'lucide-react';
import { RepairJob, Customer, RepairStatus } from '../types';

export const Repairs: React.FC = () => {
  const [repairs, setRepairs] = useState<RepairJob[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedJob, setSelectedJob] = useState<RepairJob | null>(null);
  const [jobHistory, setJobHistory] = useState<any[]>([]);

  // Add job form state (NO IMEI FIELD!)
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [reportedProblem, setReportedProblem] = useState('');
  const [deviceCondition, setDeviceCondition] = useState('');
  const [accessoriesReceived, setAccessoriesReceived] = useState('');
  const [repairNotes, setRepairNotes] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('0');
  const [advancePayment, setAdvancePayment] = useState('0');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchRepairs();
    fetchCustomers();
  }, [search, statusFilter, dateFilter]);

  const fetchRepairs = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/repairs', {
        params: { search, status: statusFilter, filterDate: dateFilter },
      });
      setRepairs(res.data);
    } catch (err) {
      console.error('Failed to fetch repair jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await axios.get('/api/customers?limit=200');
      setCustomers(res.data.customers);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedCustomerId || !brand || !model || !reportedProblem || !deviceCondition) {
      setError('Please fill in Customer, Brand, Model, Reported Problem, and Device Condition.');
      return;
    }

    setSubmitting(true);

    try {
      const res = await axios.post('/api/repairs', {
        customerId: Number(selectedCustomerId),
        brand,
        model,
        color,
        reportedProblem,
        deviceCondition,
        accessoriesReceived,
        repairNotes,
        estimatedCost: Number(estimatedCost),
        advancePayment: Number(advancePayment),
        expectedDeliveryDate,
      });

      setShowAddModal(false);
      resetForm();
      fetchRepairs();
      alert(`Repair job ${res.data.id} created successfully! PDF Job Card and WhatsApp notification generated.`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create repair job.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (jobId: string, newStatus: RepairStatus) => {
    try {
      const res = await axios.put(`/api/repairs/${jobId}/status`, { status: newStatus });
      fetchRepairs();
      if (selectedJob && selectedJob.id === jobId) {
        setSelectedJob(res.data);
      }
      alert(`Status updated to ${newStatus}. ${newStatus === 'DONE' ? 'WhatsApp completion notification triggered!' : ''}`);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update status.');
    }
  };

  const openJobDetail = async (job: RepairJob) => {
    setSelectedJob(job);
    setShowDetailModal(true);
    try {
      const res = await axios.get(`/api/repairs/${job.id}`);
      setSelectedJob(res.data.job);
      setJobHistory(res.data.statusHistory);
    } catch (err) {
      console.error(err);
    }
  };

  const resetForm = () => {
    setSelectedCustomerId('');
    setBrand('');
    setModel('');
    setColor('');
    setReportedProblem('');
    setDeviceCondition('Minor scratches, glass okay');
    setAccessoriesReceived('Sim tray, back cover');
    setRepairNotes('');
    setEstimatedCost('0');
    setAdvancePayment('0');
    setExpectedDeliveryDate('');
    setError('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Wrench className="w-6 h-6 text-cmc-red" />
            <span>Repair Job Management</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Track repair jobs, update repair status (Not Started • In Progress • Done), & print job cards
          </p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setShowAddModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/25 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Repair Job</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-cmc-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Job ID, customer, brand, model..."
            className="w-full bg-cmc-card border border-cmc-border rounded-xl py-2.5 pl-10 pr-4 text-xs text-white placeholder-cmc-muted focus:outline-none focus:border-cmc-red"
          />
        </div>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cmc-red"
        >
          <option value="">All Repair Statuses</option>
          <option value="NOT_STARTED">Not Started</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="DONE">Done</option>
        </select>

        {/* Date Quick Filter */}
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cmc-red"
        >
          <option value="">All Dates</option>
          <option value="received_today">Mobiles Received Today</option>
          <option value="completed_today">Mobiles Marked Done Today</option>
        </select>
      </div>

      {/* Repairs Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase tracking-wider font-bold">
              <tr>
                <th className="p-4">Job ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Device</th>
                <th className="p-4">Reported Problem</th>
                <th className="p-4">Est. Cost</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-cmc-muted">
                    Loading repair jobs...
                  </td>
                </tr>
              ) : repairs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-cmc-muted">
                    No repair jobs found.
                  </td>
                </tr>
              ) : (
                repairs.map((job) => (
                  <tr key={job.id} className="hover:bg-cmc-card-hover transition-colors">
                    <td className="p-4 font-mono font-bold text-white">
                      <button onClick={() => openJobDetail(job)} className="hover:text-cmc-red">
                        {job.id}
                      </button>
                      <div className="text-[10px] text-cmc-muted">
                        {new Date(job.received_at).toLocaleDateString('en-IN')}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-gray-200">{job.customer_name}</div>
                      <div className="text-[10px] text-cmc-muted font-mono">{job.customer_phone}</div>
                    </td>
                    <td className="p-4 text-gray-300 font-medium">
                      {job.brand} {job.model} {job.color ? `(${job.color})` : ''}
                    </td>
                    <td className="p-4 text-cmc-muted max-w-[180px] truncate">{job.reported_problem}</td>
                    <td className="p-4 font-mono text-gray-200">
                      ₹{Number(job.estimated_cost).toFixed(2)}
                      {job.advance_payment > 0 && (
                        <div className="text-[10px] text-emerald-400">Adv: ₹{job.advance_payment}</div>
                      )}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <a
                        href={`/api/pdf/job-card/${job.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cmc-charcoal border border-cmc-border text-xs font-semibold text-gray-300 hover:text-white hover:border-cmc-red"
                      >
                        <FileText className="w-3.5 h-3.5 text-cmc-red" />
                        <span>PDF</span>
                      </a>

                      <button
                        onClick={() => openJobDetail(job)}
                        className="px-2.5 py-1 rounded-lg bg-cmc-red/20 border border-cmc-red/40 text-xs font-semibold text-cmc-red hover:bg-cmc-red hover:text-white"
                      >
                        View & Update
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Repair Job Modal (NO IMEI FIELD!) */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Create New Repair Job (Not Started)"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateJob} className="space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200">
              {error}
            </div>
          )}

          {/* Customer Selection */}
          <div>
            <label className="block font-semibold text-gray-300 mb-1">
              Select Customer *
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
              required
            >
              <option value="">Select an existing customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Brand *</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Samsung, Apple, Vivo"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Model *</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. Galaxy S23, iPhone 14"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Color</label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Black, Blue"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Reported Problem *</label>
            <input
              type="text"
              value={reportedProblem}
              onChange={(e) => setReportedProblem(e.target.value)}
              placeholder="e.g. Display glass cracked, Battery draining fast, Charging port loose"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Device Condition *</label>
              <input
                type="text"
                value={deviceCondition}
                onChange={(e) => setDeviceCondition(e.target.value)}
                placeholder="e.g. Scratches on back, display working"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Accessories Received</label>
              <input
                type="text"
                value={accessoriesReceived}
                onChange={(e) => setAccessoriesReceived(e.target.value)}
                placeholder="e.g. Sim tray, Memory card, Case"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Estimated Cost (₹)</label>
              <input
                type="number"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Advance Payment (₹)</label>
              <input
                type="number"
                value={advancePayment}
                onChange={(e) => setAdvancePayment(e.target.value)}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Expected Delivery Date</label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Repair Notes</label>
            <textarea
              value={repairNotes}
              onChange={(e) => setRepairNotes(e.target.value)}
              placeholder="Internal technician notes..."
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white h-16"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 rounded-xl bg-cmc-charcoal border border-cmc-border text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold shadow-lg shadow-cmc-red/20"
            >
              {submitting ? 'Generating Job Card...' : 'Create Repair Job'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Repair Job Detail & Status Transition Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={`Repair Job: ${selectedJob?.id || ''}`}
        maxWidth="2xl"
      >
        {selectedJob && (
          <div className="space-y-6 text-xs">
            {/* Status Control Card */}
            <div className="p-4 rounded-xl bg-cmc-charcoal border border-cmc-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-300">Current Status:</span>
                <StatusBadge status={selectedJob.status} />
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-cmc-border">
                <span className="font-semibold text-cmc-muted">Change Status To:</span>
                <button
                  onClick={() => handleStatusChange(selectedJob.id, 'NOT_STARTED')}
                  disabled={selectedJob.status === 'NOT_STARTED'}
                  className="px-3 py-1.5 rounded-lg bg-amber-950/40 border border-amber-800/50 text-amber-300 disabled:opacity-30 font-semibold"
                >
                  Not Started
                </button>
                <button
                  onClick={() => handleStatusChange(selectedJob.id, 'IN_PROGRESS')}
                  disabled={selectedJob.status === 'IN_PROGRESS'}
                  className="px-3 py-1.5 rounded-lg bg-blue-950/40 border border-blue-800/50 text-blue-300 disabled:opacity-30 font-semibold"
                >
                  In Progress
                </button>
                <button
                  onClick={() => handleStatusChange(selectedJob.id, 'DONE')}
                  disabled={selectedJob.status === 'DONE'}
                  className="px-3 py-1.5 rounded-lg bg-emerald-950/40 border border-emerald-800/50 text-emerald-300 disabled:opacity-30 font-bold"
                >
                  Done (Ready)
                </button>
              </div>
            </div>

            {/* Job Summary Grid */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-cmc-charcoal border border-cmc-border">
              <div>
                <span className="text-cmc-muted block">Customer Name:</span>
                <span className="font-bold text-white">{selectedJob.customer_name}</span>
              </div>
              <div>
                <span className="text-cmc-muted block">Phone:</span>
                <span className="font-mono text-gray-200">{selectedJob.customer_phone}</span>
              </div>
              <div>
                <span className="text-cmc-muted block">Device Model:</span>
                <span className="text-gray-200">{selectedJob.brand} {selectedJob.model}</span>
              </div>
              <div>
                <span className="text-cmc-muted block">Reported Issue:</span>
                <span className="text-gray-200">{selectedJob.reported_problem}</span>
              </div>
              <div>
                <span className="text-cmc-muted block">Estimated Cost:</span>
                <span className="font-mono text-white">₹{selectedJob.estimated_cost}</span>
              </div>
              <div>
                <span className="text-cmc-muted block">Advance Paid:</span>
                <span className="font-mono text-emerald-400">₹{selectedJob.advance_payment}</span>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex items-center gap-3">
              <a
                href={`/api/pdf/job-card/${selectedJob.id}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cmc-red text-white font-bold"
              >
                <FileText className="w-4 h-4" />
                <span>Download PDF Job Card</span>
              </a>
            </div>

            {/* Status History Timeline */}
            <div className="space-y-2">
              <h4 className="font-bold text-white">Status Timeline</h4>
              <div className="space-y-1.5">
                {jobHistory.map((h, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-cmc-charcoal border border-cmc-border flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-bold text-gray-200">{h.new_status}</span>
                      <span className="text-cmc-muted ml-2">by {h.changed_by_name || 'System'}</span>
                    </div>
                    <span className="text-cmc-muted">{new Date(h.created_at).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
