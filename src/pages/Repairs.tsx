import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badge';
import { Autocomplete, AutocompleteOption } from '../components/Autocomplete';
import { MultiSelect } from '../components/MultiSelect';
import { useAuth } from '../context/AuthContext';
import {
  COMMON_BRANDS,
  getModelsForBrand,
  COMMON_COLORS,
  PROBLEM_OPTIONS,
  COMMON_CONDITIONS,
  COMMON_ACCESSORIES,
} from '../data/repairData';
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
  Calendar,
  Lock,
} from 'lucide-react';
import { RepairJob, Customer, RepairStatus } from '../types';

export const Repairs: React.FC = () => {
  const { user } = useAuth();
  const canBackdate = user?.role === 'ADMIN' || Boolean(user?.canBackdateRepairs);
  const todayKolkata = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().split('T')[0];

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
  const [phoneQuery, setPhoneQuery] = useState('');
  const [phoneSearching, setPhoneSearching] = useState(false);
  const [lookupCustomer, setLookupCustomer] = useState<Customer | null>(null);
  const [customerHistory, setCustomerHistory] = useState<any | null>(null);
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerAltPhone, setNewCustomerAltPhone] = useState('');
  const [sendWhatsAppOnCreate, setSendWhatsAppOnCreate] = useState(true);

  const [receivedDate, setReceivedDate] = useState(todayKolkata);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [reportedProblem, setReportedProblem] = useState('');
  const [deviceCondition, setDeviceCondition] = useState('Minor scratches, display working');
  const [accessoriesReceivedList, setAccessoriesReceivedList] = useState<string[]>(['SIM Tray', 'Back Case/Cover']);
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

  // Debounced phone lookup effect
  useEffect(() => {
    const cleaned = phoneQuery.replace(/[^\d+]/g, '');
    // If phone has 10 digits or more, perform debounced lookup
    if (cleaned.length >= 10) {
      const timer = setTimeout(async () => {
        setPhoneSearching(true);
        try {
          const res = await axios.get('/api/customers/lookup-by-phone', {
            params: { phone: cleaned }
          });
          if (res.data.found && res.data.customer) {
            setLookupCustomer(res.data.customer);
            setCustomerHistory(res.data.history);
            setIsNewCustomer(false);
          } else {
            setLookupCustomer(null);
            setCustomerHistory(null);
            setIsNewCustomer(true);
          }
        } catch (lookupErr) {
          console.error('Phone lookup error:', lookupErr);
        } finally {
          setPhoneSearching(false);
        }
      }, 350);
      return () => clearTimeout(timer);
    } else {
      setLookupCustomer(null);
      setCustomerHistory(null);
      setIsNewCustomer(false);
    }
  }, [phoneQuery]);

  // Brand-dependent model suggestions
  const modelSuggestions = React.useMemo(() => {
    return getModelsForBrand(brand);
  }, [brand]);

  // Handler for Brand change: Clears incompatible model if brand changed
  const handleBrandChange = (newBrand: string) => {
    setBrand(newBrand);
    if (model) {
      const allowedModels = getModelsForBrand(newBrand);
      // If previous model is from a known brand list and not in the new brand's list, clear it
      if (allowedModels.length > 0 && !allowedModels.includes(model)) {
        setModel('');
      }
    }
  };

  // Customer options mapped for Autocomplete
  const customerOptions: AutocompleteOption[] = React.useMemo(() => {
    return customers.map(c => ({
      label: `${c.name} (${c.phone})`,
      value: String(c.id),
      sublabel: c.address ? `Address: ${c.address}` : undefined,
    }));
  }, [customers]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanedPhone = phoneQuery.replace(/[^\d+]/g, '');
    if (!cleanedPhone || cleanedPhone.length < 10) {
      setError('Please provide a valid 10-digit mobile number.');
      return;
    }

    if (isNewCustomer && !newCustomerName.trim()) {
      setError('Please enter the customer name for the new customer.');
      return;
    }

    if (!lookupCustomer && !isNewCustomer) {
      setError('Please enter customer phone and details.');
      return;
    }

    if (!brand.trim() || !model.trim() || !reportedProblem.trim() || !deviceCondition.trim()) {
      setError('Please fill in Brand, Model, Reported Problem, and Device Condition.');
      return;
    }

    // Check backdating permissions
    if (receivedDate < todayKolkata && !canBackdate) {
      setError('You are not authorized to create backdated repair jobs. Please select today or a future date.');
      return;
    }

    setSubmitting(true);

    try {
      const payload: any = {
        brand: brand.trim(),
        model: model.trim(),
        color: color.trim(),
        reportedProblem: reportedProblem.trim(),
        deviceCondition: deviceCondition.trim(),
        accessoriesReceived: accessoriesReceivedList.join(', '),
        repairNotes: repairNotes.trim(),
        estimatedCost: Number(estimatedCost),
        advancePayment: Number(advancePayment),
        expectedDeliveryDate,
        receivedAt: receivedDate ? `${receivedDate}T12:00:00+05:30` : undefined,
      };

      if (lookupCustomer) {
        payload.customerId = lookupCustomer.id;
      } else {
        payload.customerData = {
          name: newCustomerName.trim(),
          phone: cleanedPhone,
          altPhone: newCustomerAltPhone.trim() || undefined,
          address: newCustomerAddress.trim() || undefined,
        };
      }

      const res = await axios.post('/api/repairs', payload);
      const created = res.data;

      setShowAddModal(false);
      resetForm();
      fetchRepairs();

      // If user checked Send WhatsApp Confirmation
      if (sendWhatsAppOnCreate) {
        const custName = created.customer_name || newCustomerName || lookupCustomer?.name || 'Customer';
        const balance = (Number(estimatedCost) - Number(advancePayment)).toFixed(2);
        const msg = 
`Hello ${custName},

Thank you for choosing CMC Complete Mobile Care.

Your repair job has been registered successfully.

Job ID: ${created.id}
Mobile Number: ${cleanedPhone}
Device: ${brand.trim()} ${model.trim()}
Reported Issue: ${reportedProblem.trim()}
Repair Received Date: ${receivedDate}
Expected Delivery Date: ${expectedDeliveryDate || 'Will be informed'}
Estimated Repair Cost: ₹${estimatedCost}
Advance Paid: ₹${advancePayment}
Balance: ₹${balance}

We will keep you updated about your repair.

Thank you for trusting CMC Complete Mobile Care!`;

        const waUrl = `https://wa.me/91${cleanedPhone.slice(-10)}?text=${encodeURIComponent(msg)}`;
        window.open(waUrl, '_blank');
      }

      alert(`Repair job ${created.id} created successfully! Job Card PDF generated.`);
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
    setPhoneQuery('');
    setPhoneSearching(false);
    setLookupCustomer(null);
    setCustomerHistory(null);
    setIsNewCustomer(false);
    setNewCustomerName('');
    setNewCustomerAddress('');
    setNewCustomerAltPhone('');
    setSendWhatsAppOnCreate(true);
    setReceivedDate(todayKolkata);
    setBrand('');
    setModel('');
    setColor('');
    setReportedProblem('');
    setDeviceCondition('Minor scratches, display working');
    setAccessoriesReceivedList(['SIM Tray', 'Back Case/Cover']);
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
          <h1 className="text-2xl font-black text-cmc-text flex items-center gap-2">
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
            className="w-full bg-cmc-card border border-cmc-border rounded-xl py-2.5 pl-10 pr-4 text-xs text-cmc-text placeholder-cmc-muted focus:outline-none focus:border-cmc-red"
          />
        </div>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-2.5 text-xs text-cmc-text focus:outline-none focus:border-cmc-red"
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
          className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-2.5 text-xs text-cmc-text focus:outline-none focus:border-cmc-red"
        >
          <option value="">All Dates</option>
          <option value="received_today">Mobiles Received Today</option>
          <option value="completed_today">Mobiles Marked Done Today</option>
        </select>
      </div>

      {/* Repairs Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-card border-b border-cmc-border text-cmc-muted uppercase tracking-wider font-bold">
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
                    <td className="p-4 font-mono font-bold text-cmc-text">
                      <button onClick={() => openJobDetail(job)} className="hover:text-cmc-red">
                        {job.id}
                      </button>
                      <div className="text-[10px] text-cmc-muted">
                        {new Date(job.received_at).toLocaleDateString('en-IN')}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-cmc-text">{job.customer_name}</div>
                      <div className="text-[10px] text-cmc-muted font-mono">{job.customer_phone}</div>
                    </td>
                    <td className="p-4 text-cmc-text font-medium">
                      {job.brand} {job.model} {job.color ? `(${job.color})` : ''}
                    </td>
                    <td className="p-4 text-cmc-muted max-w-[180px] truncate">{job.reported_problem}</td>
                    <td className="p-4 font-mono text-cmc-text font-semibold">
                      ₹{Number(job.estimated_cost).toFixed(2)}
                      {job.advance_payment > 0 && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Adv: ₹{job.advance_payment}</div>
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
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cmc-card border border-cmc-border text-xs font-semibold text-cmc-text hover:border-cmc-red transition-all"
                      >
                        <FileText className="w-3.5 h-3.5 text-cmc-red" />
                        <span>PDF</span>
                      </a>

                      <button
                        onClick={() => openJobDetail(job)}
                        className="px-2.5 py-1.5 rounded-lg bg-cmc-red/10 border border-cmc-red/30 text-xs font-semibold text-cmc-red hover:bg-cmc-red hover:text-white transition-all"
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
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateJob} className="space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Phone Number First & Customer Identification Row */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
              {/* Phone Input with Country Code and Live Search Indicator */}
              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Customer Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  {phoneSearching ? (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium animate-pulse">
                      <Clock className="w-3 h-3" /> Searching customer...
                    </span>
                  ) : lookupCustomer ? (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> Existing Customer Found
                    </span>
                  ) : isNewCustomer ? (
                    <span className="text-xs text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 bg-blue-100 dark:bg-blue-950/60 px-2 py-0.5 rounded-full">
                      <Plus className="w-3 h-3" /> New Customer Entry
                    </span>
                  ) : null}
                </div>

                <div className="flex rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 focus-within:border-emerald-500 dark:focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/20 bg-white dark:bg-slate-900 transition-all">
                  <span className="px-3 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold text-sm border-r border-slate-300 dark:border-slate-700 flex items-center gap-1 shrink-0">
                    🇮🇳 +91
                  </span>
                  <input
                    type="tel"
                    value={phoneQuery}
                    onChange={(e) => setPhoneQuery(e.target.value)}
                    placeholder="Enter 10-digit mobile number..."
                    className="flex-1 px-3.5 py-2.5 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none font-mono tracking-wider font-semibold"
                    required
                    autoFocus
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Type 10 digits to search existing customer database or register a new client
                </p>
              </div>

              {/* Repair Received Date / Backdated Entry */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Received Date <span className="text-rose-500">*</span>
                  </label>
                  {!canBackdate && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5" title="Only Admin can backdate entries">
                      <Lock className="w-2.5 h-2.5" /> Today only
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={receivedDate}
                  min={canBackdate ? undefined : todayKolkata}
                  max={todayKolkata}
                  onChange={(e) => setReceivedDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {canBackdate ? 'Admin backdating permitted' : 'Current date enforced'}
                </p>
              </div>
            </div>

            {/* Existing Customer Profile Card with History Intelligence */}
            {lookupCustomer && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {lookupCustomer.name}
                      </span>
                      <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                        {lookupCustomer.phone}
                      </span>
                    </div>
                    {lookupCustomer.address && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        📍 {lookupCustomer.address}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Total Repairs</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {customerHistory?.totalRepairs || 0}
                      </span>
                    </div>
                    {customerHistory?.totalBalanceDue > 0 && (
                      <div className="text-right bg-rose-50 dark:bg-rose-950/40 px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-900">
                        <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider block">Balance Due</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400 font-mono">
                          ₹{customerHistory.totalBalanceDue}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Previous Devices and Repairs History */}
                {customerHistory?.previousRepairs?.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1">
                      Recent Service History:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {customerHistory.previousRepairs.slice(0, 3).map((r: any) => (
                        <span key={r.id} className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          <span className="font-bold">{r.brand} {r.model}</span>
                          <span className="text-slate-400">({r.reported_problem})</span>
                          <span className="text-[10px] uppercase font-semibold text-emerald-600 dark:text-emerald-400">[{r.status}]</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* New Customer Inline Registration Form */}
            {isNewCustomer && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in duration-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Customer Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    placeholder="Enter customer name..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Customer Address / City
                  </label>
                  <input
                    type="text"
                    value={newCustomerAddress}
                    onChange={(e) => setNewCustomerAddress(e.target.value)}
                    placeholder="e.g. Station Road, Ratlam..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Device Brand, Model, Color Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Autocomplete
              label="Brand"
              required
              value={brand}
              onChange={handleBrandChange}
              options={COMMON_BRANDS}
              placeholder="e.g. Samsung, Apple, Vivo..."
              allowCustom={true}
              helperText="Select or type custom brand"
            />

            <Autocomplete
              label="Model"
              required
              value={model}
              onChange={(val) => setModel(val)}
              options={modelSuggestions}
              placeholder={brand ? `Search ${brand} models...` : 'Select brand first or type...'}
              allowCustom={true}
              helperText={brand ? `${modelSuggestions.length} models for ${brand}` : 'Type or pick brand first'}
            />

            <Autocomplete
              label="Color"
              value={color}
              onChange={(val) => setColor(val)}
              options={COMMON_COLORS}
              placeholder="e.g. Black, Blue, Gold..."
              allowCustom={true}
            />
          </div>

          {/* Reported Problem with Categorized Suggestions */}
          <div>
            <Autocomplete
              label="Reported Problem"
              required
              value={reportedProblem}
              onChange={(val) => setReportedProblem(val)}
              options={PROBLEM_OPTIONS}
              placeholder="e.g. Display glass cracked, Battery drain, Charging port..."
              allowCustom={true}
              helperText="Select from common issues or type specific customer complaint"
            />
          </div>

          {/* Device Condition & Accessories Received Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Autocomplete
              label="Device Condition"
              required
              value={deviceCondition}
              onChange={(val) => setDeviceCondition(val)}
              options={COMMON_CONDITIONS}
              placeholder="e.g. Minor scratches, display working..."
              allowCustom={true}
            />

            <MultiSelect
              label="Accessories Received"
              values={accessoriesReceivedList}
              onChange={setAccessoriesReceivedList}
              options={COMMON_ACCESSORIES}
              placeholder="Select accessories..."
              allowCustom={true}
              helperText="Press Enter to add custom item"
            />
          </div>

          {/* Pricing & Expected Delivery Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="cmc-label">Estimated Cost (₹)</label>
              <input
                type="number"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                placeholder="0.00"
                className="cmc-input font-mono"
              />
            </div>
            <div>
              <label className="cmc-label">Advance Payment (₹)</label>
              <input
                type="number"
                value={advancePayment}
                onChange={(e) => setAdvancePayment(e.target.value)}
                placeholder="0.00"
                className="cmc-input font-mono"
              />
            </div>
            <div>
              <label className="cmc-label">Expected Delivery Date</label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="cmc-input"
              />
            </div>
          </div>

          <div>
            <label className="cmc-label">Repair Notes</label>
            <textarea
              value={repairNotes}
              onChange={(e) => setRepairNotes(e.target.value)}
              placeholder="Internal technician notes..."
              className="cmc-input h-20 resize-y"
            />
          </div>

          {/* WhatsApp Confirmation Checkbox */}
          <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={sendWhatsAppOnCreate}
                onChange={(e) => setSendWhatsAppOnCreate(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500/20 border-slate-300 dark:border-slate-700"
              />
              <span className="flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Send Job Sheet & Confirmation to Customer on WhatsApp
              </span>
            </label>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
              Opens WhatsApp chat with prefilled message
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-cmc-border">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="cmc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold shadow-lg shadow-cmc-red/20 disabled:opacity-50 transition-all"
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
            <div className="p-4 rounded-xl bg-cmc-card border border-cmc-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cmc-text">Current Status:</span>
                <StatusBadge status={selectedJob.status} />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-cmc-border">
                <span className="font-semibold text-cmc-muted">Change Status To:</span>
                <button
                  onClick={() => handleStatusChange(selectedJob.id, 'NOT_STARTED')}
                  disabled={selectedJob.status === 'NOT_STARTED'}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 disabled:opacity-30 font-semibold"
                >
                  Not Started
                </button>
                <button
                  onClick={() => handleStatusChange(selectedJob.id, 'IN_PROGRESS')}
                  disabled={selectedJob.status === 'IN_PROGRESS'}
                  className="px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-300 disabled:opacity-30 font-semibold"
                >
                  In Progress
                </button>
                <button
                  onClick={() => handleStatusChange(selectedJob.id, 'DONE')}
                  disabled={selectedJob.status === 'DONE'}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 disabled:opacity-30 font-bold"
                >
                  Done (Ready)
                </button>
              </div>
            </div>

            {/* Job Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-cmc-card border border-cmc-border">
              <div>
                <span className="text-cmc-muted block font-medium">Customer Name:</span>
                <span className="font-bold text-cmc-text text-sm">{selectedJob.customer_name}</span>
              </div>
              <div>
                <span className="text-cmc-muted block font-medium">Phone:</span>
                <span className="font-mono text-cmc-text font-semibold">{selectedJob.customer_phone}</span>
              </div>
              <div>
                <span className="text-cmc-muted block font-medium">Device Model:</span>
                <span className="text-cmc-text font-medium">{selectedJob.brand} {selectedJob.model}</span>
              </div>
              <div>
                <span className="text-cmc-muted block font-medium">Reported Issue:</span>
                <span className="text-cmc-text font-medium">{selectedJob.reported_problem}</span>
              </div>
              <div>
                <span className="text-cmc-muted block font-medium">Estimated Cost:</span>
                <span className="font-mono text-cmc-text font-bold text-sm">₹{selectedJob.estimated_cost}</span>
              </div>
              <div>
                <span className="text-cmc-muted block font-medium">Advance Paid:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold text-sm">₹{selectedJob.advance_payment}</span>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`/api/pdf/job-card/${selectedJob.id}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold shadow-md shadow-cmc-red/20 transition-all text-xs"
              >
                <FileText className="w-4 h-4" />
                <span>Download / Print Job Card (A4)</span>
              </a>

              {/* WhatsApp Delivery Notification Button */}
              {selectedJob.status === 'DONE' && (
                <button
                  type="button"
                  onClick={() => {
                    const custName = selectedJob.customer_name || 'Customer';
                    const msg = 
`Hello ${custName},

Good news! Your ${selectedJob.brand} ${selectedJob.model} has been successfully repaired and is ready/delivered.

Thank you for trusting CMC Complete Mobile Care.

We truly appreciate your business. If you need any assistance or mobile repair service in the future, please feel free to contact us.

We look forward to serving you again!`;
                    const cleanPhone = (selectedJob.customer_phone || '').replace(/[^\d]/g, '').slice(-10);
                    const waUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`;
                    window.open(waUrl, '_blank');
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20 transition-all text-xs"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send Delivery WhatsApp</span>
                </button>
              )}
            </div>

            {/* Status History Timeline */}
            <div className="space-y-2">
              <h4 className="font-bold text-cmc-text text-sm">Status Timeline</h4>
              <div className="space-y-1.5">
                {jobHistory.map((h, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-cmc-card border border-cmc-border flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-bold text-cmc-text">{h.new_status}</span>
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
