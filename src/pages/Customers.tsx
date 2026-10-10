import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badge';
import {
  Users,
  Search,
  Plus,
  Phone,
  MapPin,
  Mail,
  History,
  AlertTriangle,
  GitMerge,
  FileText,
  Clock,
} from 'lucide-react';
import { Customer, RepairJob } from '../types';

export const Customers: React.FC = () => {
  const { isAdmin } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Selected customer & form states
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerDetails, setCustomerDetails] = useState<{ repairs: RepairJob[]; financialSummary: any } | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    alt_phone: '',
    address: '',
    email: '',
    notes: '',
  });

  const [duplicateWarning, setDuplicateWarning] = useState<any>(null);
  const [error, setError] = useState('');
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [mergeSecondaryId, setMergeSecondaryId] = useState('');

  useEffect(() => {
    fetchCustomers();
  }, [search]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/customers', { params: { query: search } });
      setCustomers(res.data.customers);
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneBlur = async () => {
    if (!formData.phone || formData.phone.length < 10) return;
    try {
      const res = await axios.get('/api/customers/check-duplicate', { params: { phone: formData.phone } });
      if (res.data.duplicate) {
        setDuplicateWarning(res.data.customer);
      } else {
        setDuplicateWarning(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      if (selectedCustomer) {
        // Edit existing
        await axios.put(`/api/customers/${selectedCustomer.id}`, formData);
      } else {
        // Add new
        await axios.post('/api/customers', formData);
      }
      setShowAddModal(false);
      resetForm();
      fetchCustomers();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save customer details.');
    }
  };

  const openCustomerDetails = async (cust: Customer) => {
    setSelectedCustomer(cust);
    setShowDetailModal(true);
    setCustomerDetails(null);
    try {
      const res = await axios.get(`/api/customers/${cust.id}`);
      setCustomerDetails({
        repairs: res.data.repairs,
        financialSummary: res.data.financialSummary, // null for EMPLOYEE
      });
    } catch (err) {
      console.error('Failed to load customer details:', err);
    }
  };

  const handleMerge = async () => {
    if (!mergePrimaryId || !mergeSecondaryId) return;
    try {
      await axios.post('/api/customers/merge', {
        primaryCustomerId: Number(mergePrimaryId),
        secondaryCustomerId: Number(mergeSecondaryId),
      });
      setShowMergeModal(false);
      fetchCustomers();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to merge customers.');
    }
  };

  const resetForm = () => {
    setSelectedCustomer(null);
    setFormData({ name: '', phone: '', alt_phone: '', address: '', email: '', notes: '' });
    setDuplicateWarning(null);
    setError('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-cmc-red" />
            <span>Customer Directory</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Manage customer records, repair histories & contact details
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <button
              onClick={() => setShowMergeModal(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-purple-950/40 border border-purple-800/40 text-purple-300 hover:bg-purple-900/50 text-xs font-semibold transition-all"
            >
              <GitMerge className="w-4 h-4" />
              <span>Merge Records</span>
            </button>
          )}

          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 w-4 h-4 text-cmc-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customers by name, phone, or alternate phone..."
          className="w-full bg-cmc-card border border-cmc-border rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-cmc-muted focus:outline-none focus:border-cmc-red"
        />
      </div>

      {/* Customers Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase tracking-wider font-bold">
              <tr>
                <th className="p-4">Customer Name</th>
                <th className="p-4">Primary Phone</th>
                <th className="p-4">Alt Phone</th>
                <th className="p-4">Total Repairs</th>
                <th className="p-4">Last Visit</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-cmc-muted">
                    Loading customer directory...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-cmc-muted">
                    No customers found matching "{search}".
                  </td>
                </tr>
              ) : (
                customers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-cmc-card-hover transition-colors">
                    <td className="p-4 font-bold text-white">
                      <button
                        onClick={() => openCustomerDetails(cust)}
                        className="hover:text-cmc-red text-left font-semibold"
                      >
                        {cust.name}
                      </button>
                      {cust.address && (
                        <div className="text-[10px] text-cmc-muted truncate max-w-[200px]">{cust.address}</div>
                      )}
                    </td>
                    <td className="p-4 font-mono text-gray-200">{cust.phone}</td>
                    <td className="p-4 font-mono text-cmc-muted">{cust.alt_phone || '-'}</td>
                    <td className="p-4 font-semibold text-gray-300">
                      <span className="px-2 py-0.5 rounded-md bg-cmc-charcoal border border-cmc-border">
                        {cust.total_repairs || 0} repairs
                      </span>
                    </td>
                    <td className="p-4 text-cmc-muted">
                      {cust.last_visit ? new Date(cust.last_visit).toLocaleDateString('en-IN') : 'New'}
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => openCustomerDetails(cust)}
                        className="px-2.5 py-1 rounded-lg bg-cmc-charcoal border border-cmc-border text-xs font-semibold hover:border-cmc-red text-gray-300"
                      >
                        History
                      </button>
                      <button
                        onClick={() => {
                          setSelectedCustomer(cust);
                          setFormData({
                            name: cust.name,
                            phone: cust.phone,
                            alt_phone: cust.alt_phone || '',
                            address: cust.address || '',
                            email: cust.email || '',
                            notes: cust.notes || '',
                          });
                          setShowAddModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-cmc-red/20 border border-cmc-red/40 text-xs font-semibold text-cmc-red hover:bg-cmc-red hover:text-white"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={selectedCustomer ? 'Edit Customer Details' : 'Add New Customer'}
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
              {error}
            </div>
          )}

          {duplicateWarning && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-800 text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Possible Duplicate Detected!</span> Customer "{duplicateWarning.name}" already exists with phone {duplicateWarning.phone}.
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Rahul Sharma"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Primary Phone *
              </label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                onBlur={handlePhoneBlur}
                placeholder="10-digit mobile number"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Alternate Phone (Optional)
              </label>
              <input
                type="text"
                value={formData.alt_phone}
                onChange={(e) => setFormData({ ...formData, alt_phone: e.target.value })}
                placeholder="Alternate phone"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              Address (Optional)
            </label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="e.g. Near Station Road, Ratlam"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              Email (Optional)
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="e.g. customer@gmail.com"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              Customer Notes
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Special customer requests or history notes..."
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-cmc-red h-20"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 rounded-xl bg-cmc-charcoal border border-cmc-border text-xs font-semibold text-gray-300 hover:bg-cmc-border"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/20"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Detail & Repair History Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={`Customer Profile: ${selectedCustomer?.name || ''}`}
        maxWidth="2xl"
      >
        {selectedCustomer && (
          <div className="space-y-6">
            {/* Contact Details Card */}
            <div className="p-4 rounded-xl bg-cmc-charcoal border border-cmc-border space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-cmc-muted block">Phone:</span>
                  <span className="font-mono font-bold text-white">{selectedCustomer.phone}</span>
                </div>
                <div>
                  <span className="text-cmc-muted block">Alt Phone:</span>
                  <span className="font-mono text-gray-300">{selectedCustomer.alt_phone || 'None'}</span>
                </div>
                <div>
                  <span className="text-cmc-muted block">Address:</span>
                  <span className="text-gray-200">{selectedCustomer.address || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-cmc-muted block">Email:</span>
                  <span className="text-gray-200">{selectedCustomer.email || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* ADMIN ONLY Financial Breakdown */}
            {isAdmin && customerDetails?.financialSummary && (
              <div className="p-4 rounded-xl bg-purple-950/40 border border-purple-800/40 space-y-2">
                <div className="text-xs font-bold text-purple-300 uppercase">
                  Financial Summary (Admin Only)
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-cmc-muted block">Total Invoiced:</span>
                    <span className="font-bold text-white">₹{Number(customerDetails.financialSummary.total_invoiced).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-cmc-muted block">Total Advance:</span>
                    <span className="font-bold text-emerald-400">₹{Number(customerDetails.financialSummary.total_advance).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-cmc-muted block">Balance Due:</span>
                    <span className="font-bold text-rose-400">₹{Number(customerDetails.financialSummary.total_balance_due).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Repair Job History */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-cmc-red" />
                <span>Associated Repair Jobs ({customerDetails?.repairs?.length || 0})</span>
              </h4>

              <div className="space-y-2">
                {!customerDetails?.repairs || customerDetails.repairs.length === 0 ? (
                  <div className="p-4 text-center text-xs text-cmc-muted bg-cmc-charcoal rounded-xl border border-cmc-border">
                    No repair history on record for this customer.
                  </div>
                ) : (
                  customerDetails.repairs.map((job) => (
                    <div
                      key={job.id}
                      className="p-3.5 rounded-xl bg-cmc-charcoal border border-cmc-border flex items-center justify-between text-xs hover:border-cmc-red/60 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white">{job.id}</span>
                          <StatusBadge status={job.status} />
                        </div>
                        <div className="text-gray-300 font-semibold mt-1">
                          {job.brand} {job.model} ({job.reported_problem})
                        </div>
                        <div className="text-[10px] text-cmc-muted mt-0.5">
                          Received: {new Date(job.received_at).toLocaleDateString('en-IN')}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={`/api/pdf/job-card/${job.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 rounded-lg bg-cmc-card border border-cmc-border text-gray-300 hover:text-white flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5 text-cmc-red" />
                          <span>PDF</span>
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Merge Customers Modal (Admin Only) */}
      <Modal
        isOpen={showMergeModal}
        onClose={() => setShowMergeModal(false)}
        title="Merge Duplicate Customer Records (Admin Only)"
      >
        <div className="space-y-4 text-xs">
          <p className="text-cmc-muted">
            Select the primary customer record to keep and the secondary record to merge. All repair jobs and invoice history will be re-linked to the primary customer.
          </p>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">
              Primary Customer (Target to keep)
            </label>
            <select
              value={mergePrimaryId}
              onChange={(e) => setMergePrimaryId(e.target.value)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
            >
              <option value="">Select primary customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) - ID #{c.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">
              Secondary Customer (Record to delete after merge)
            </label>
            <select
              value={mergeSecondaryId}
              onChange={(e) => setMergeSecondaryId(e.target.value)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
            >
              <option value="">Select secondary customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) - ID #{c.id}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              onClick={() => setShowMergeModal(false)}
              className="px-4 py-2 rounded-xl bg-cmc-charcoal border border-cmc-border text-gray-300"
            >
              Cancel
            </button>
            <button
              onClick={handleMerge}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold"
            >
              Confirm & Merge Records
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
