import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badge';
import {
  Receipt,
  Search,
  Plus,
  IndianRupee,
  CreditCard,
  FileText,
  CheckCircle,
  Clock,
  Printer,
} from 'lucide-react';
import { Invoice, RepairJob } from '../types';

export const Billing: React.FC = () => {
  const { isAdmin } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // Create Invoice Form
  const [repairJobs, setRepairJobs] = useState<RepairJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [laborCharges, setLaborCharges] = useState('500');
  const [discount, setDiscount] = useState('0');
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');

  // Payment Form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [payRefNo, setPayRefNo] = useState('');

  useEffect(() => {
    fetchInvoices();
    fetchUnbilledJobs();
  }, [search, paymentStatusFilter]);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/billing/invoices', {
        params: { search, paymentStatus: paymentStatusFilter },
      });
      setInvoices(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnbilledJobs = async () => {
    try {
      const res = await axios.get('/api/repairs?limit=100');
      setRepairJobs(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedJobId) {
      setError('Please select a Repair Job.');
      return;
    }

    try {
      const res = await axios.post('/api/billing/invoices', {
        repairJobId: selectedJobId,
        laborCharges: Number(laborCharges),
        discount: Number(discount),
        items,
      });

      setShowCreateModal(false);
      fetchInvoices();
      alert(`Invoice ${res.data.id} generated successfully!`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create invoice.');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || !payAmount) return;

    try {
      await axios.post('/api/billing/payments', {
        invoiceId: selectedInvoice.id,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        referenceNo: payRefNo,
      });

      setShowPaymentModal(false);
      fetchInvoices();
      alert('Payment recorded successfully!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to record payment.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-cmc-text flex items-center gap-2">
            <Receipt className="w-6 h-6 text-cmc-red" />
            <span>Billing & Invoices</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Generate repair invoices, record Cash/UPI payments & manage customer balances
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedJobId('');
            setLaborCharges('500');
            setDiscount('0');
            setShowCreateModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/25 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Generate Invoice</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-cmc-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Invoice ID, Job ID, customer name, phone..."
            className="w-full bg-cmc-card border border-cmc-border rounded-xl py-2.5 pl-10 pr-4 text-xs text-cmc-text placeholder-cmc-muted focus:outline-none focus:border-cmc-red"
          />
        </div>

        <select
          value={paymentStatusFilter}
          onChange={(e) => setPaymentStatusFilter(e.target.value)}
          className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-2.5 text-xs text-cmc-text focus:outline-none focus:border-cmc-red"
        >
          <option value="">All Payment Statuses</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PAID">Paid</option>
        </select>
      </div>

      {/* Invoices Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-card border-b border-cmc-border text-cmc-muted uppercase tracking-wider font-bold">
              <tr>
                <th className="p-4">Invoice ID</th>
                <th className="p-4">Job ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Total Amount</th>
                <th className="p-4">Advance Paid</th>
                <th className="p-4">Balance Due</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-cmc-muted">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-cmc-muted">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-cmc-card-hover transition-colors">
                    <td className="p-4 font-mono font-bold text-cmc-text">{inv.id}</td>
                    <td className="p-4 font-mono text-cmc-text font-medium">{inv.repair_job_id}</td>
                    <td className="p-4">
                      <div className="font-semibold text-cmc-text">{inv.customer_name}</div>
                      <div className="text-[10px] text-cmc-muted font-mono">{inv.customer_phone}</div>
                    </td>
                    <td className="p-4 font-mono font-bold text-cmc-text">₹{Number(inv.total_amount).toFixed(2)}</td>
                    <td className="p-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">₹{Number(inv.advance_paid).toFixed(2)}</td>
                    <td className="p-4 font-mono font-bold text-rose-600 dark:text-rose-400">₹{Number(inv.balance_due).toFixed(2)}</td>
                    <td className="p-4">
                      <StatusBadge status={inv.payment_status} />
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {inv.balance_due > 0 && (
                        <button
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setPayAmount(String(inv.balance_due));
                            setPayMethod('CASH');
                            setPayRefNo('');
                            setShowPaymentModal(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-all"
                        >
                          Collect Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Invoice Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Generate Repair Invoice"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4 text-xs">
          {error && <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 font-medium">{error}</div>}

          <div>
            <label className="cmc-label">Select Repair Job <span className="text-cmc-red">*</span></label>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="cmc-input"
              required
            >
              <option value="">Select repair job to bill...</option>
              {repairJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.id} - {j.customer_name} ({j.brand} {j.model})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cmc-label">Labor / Service Charges (₹)</label>
              <input
                type="number"
                value={laborCharges}
                onChange={(e) => setLaborCharges(e.target.value)}
                className="cmc-input font-mono"
              />
            </div>
            <div>
              <label className="cmc-label">Discount (₹)</label>
              <input
                type="number"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="cmc-input font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-cmc-border">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="cmc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold transition-all shadow-md shadow-cmc-red/20"
            >
              Generate Invoice
            </button>
          </div>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        title={`Record Payment for ${selectedInvoice?.id || ''}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-cmc-card border border-cmc-border flex justify-between items-center">
            <span className="text-cmc-muted font-medium">Remaining Balance Due:</span>
            <span className="font-mono font-bold text-rose-600 dark:text-rose-400 text-sm">₹{selectedInvoice?.balance_due}</span>
          </div>

          <div>
            <label className="cmc-label">Payment Method</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayMethod('CASH')}
                className={`py-2 rounded-xl border font-bold transition-all ${
                  payMethod === 'CASH' ? 'bg-cmc-red border-cmc-red text-white shadow-md shadow-cmc-red/20' : 'bg-cmc-card border-cmc-border text-cmc-muted hover:text-cmc-text'
                }`}
              >
                💵 Cash
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('UPI')}
                className={`py-2 rounded-xl border font-bold transition-all ${
                  payMethod === 'UPI' ? 'bg-cmc-red border-cmc-red text-white shadow-md shadow-cmc-red/20' : 'bg-cmc-card border-cmc-border text-cmc-muted hover:text-cmc-text'
                }`}
              >
                📱 UPI / GPay / PhonePe
              </button>
            </div>
          </div>

          <div>
            <label className="cmc-label">Payment Amount (₹) <span className="text-cmc-red">*</span></label>
            <input
              type="number"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="cmc-input font-mono"
              required
            />
          </div>

          {payMethod === 'UPI' && (
            <div>
              <label className="cmc-label">UPI Transaction Reference No</label>
              <input
                type="text"
                value={payRefNo}
                onChange={(e) => setPayRefNo(e.target.value)}
                placeholder="e.g. 329182746192"
                className="cmc-input font-mono"
              />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-cmc-border">
            <button
              type="button"
              onClick={() => setShowPaymentModal(false)}
              className="cmc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all shadow-md"
            >
              Record Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
