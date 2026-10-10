import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { DollarSign, Plus, Trash2, Calendar, FileText } from 'lucide-react';
import { Expense } from '../types';

export const Expenses: React.FC = () => {
  const { isAdmin } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [category, setCategory] = useState('Spare Parts Purchase');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [supplierRef, setSupplierRef] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchExpenses();
  }, [categoryFilter]);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/expenses', { params: { category: categoryFilter } });
      setExpenses(res.data.expenses);
      setTotalExpenses(res.data.totalExpenses);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!amount || Number(amount) <= 0 || !description) {
      setError('Please provide a valid amount and description.');
      return;
    }

    try {
      await axios.post('/api/expenses', {
        category,
        amount: Number(amount),
        description,
        supplierReference: supplierRef,
      });

      setShowAddModal(false);
      setAmount('');
      setDescription('');
      setSupplierRef('');
      fetchExpenses();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to record expense.');
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this expense record?')) return;
    try {
      await axios.delete(`/api/expenses/${id}`);
      fetchExpenses();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete expense.');
    }
  };

  if (!isAdmin) {
    return <div className="p-8 text-center text-rose-400">Access Denied. Expenses are Admin-only.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-cmc-red" />
            <span>Shop Expense Management (Admin Only)</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Log shop operational expenses, spare part purchases, rent & utilities
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/25 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Record Expense</span>
        </button>
      </div>

      {/* Expense Summary Banner */}
      <div className="p-5 rounded-2xl bg-cmc-card border border-cmc-border flex items-center justify-between">
        <div>
          <div className="text-xs text-cmc-muted font-medium">Total Logged Expenses</div>
          <div className="text-3xl font-black text-rose-400 mt-1">₹{Number(totalExpenses).toFixed(2)}</div>
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-cmc-charcoal border border-cmc-border rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="">All Categories</option>
          <option value="Spare Parts Purchase">Spare Parts Purchase</option>
          <option value="Shop Rent">Shop Rent</option>
          <option value="Electricity & Utilities">Electricity & Utilities</option>
          <option value="Tools & Equipment">Tools & Equipment</option>
          <option value="Tea & Snacks">Tea & Snacks</option>
          <option value="Salary">Salary</option>
          <option value="Miscellaneous">Miscellaneous</option>
        </select>
      </div>

      {/* Expenses Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase tracking-wider font-bold">
              <tr>
                <th className="p-4">Date</th>
                <th className="p-4">Category</th>
                <th className="p-4">Description</th>
                <th className="p-4">Supplier / Ref</th>
                <th className="p-4">Amount</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-cmc-muted">Loading expenses...</td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-cmc-muted">No expense records found.</td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-cmc-card-hover transition-colors">
                    <td className="p-4 font-mono text-gray-300">
                      {new Date(exp.expense_date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="p-4 font-semibold text-white">{exp.category}</td>
                    <td className="p-4 text-cmc-muted">{exp.description}</td>
                    <td className="p-4 text-gray-400">{exp.supplier_reference || '-'}</td>
                    <td className="p-4 font-mono font-bold text-rose-400">₹{Number(exp.amount).toFixed(2)}</td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="p-1.5 rounded-lg bg-rose-950/40 border border-rose-800/40 text-rose-400 hover:bg-rose-900"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Record Shop Expense">
        <form onSubmit={handleAddExpense} className="space-y-4 text-xs">
          {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200">{error}</div>}

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Expense Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
            >
              <option value="Spare Parts Purchase">Spare Parts Purchase</option>
              <option value="Shop Rent">Shop Rent</option>
              <option value="Electricity & Utilities">Electricity & Utilities</option>
              <option value="Tools & Equipment">Tools & Equipment</option>
              <option value="Tea & Snacks">Tea & Snacks</option>
              <option value="Salary">Salary</option>
              <option value="Miscellaneous">Miscellaneous</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Amount (₹) *</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 1500"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Description *</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Purchased 5 Samsung displays from Ratlam supplier"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Supplier / Invoice Ref</label>
            <input
              type="text"
              value={supplierRef}
              onChange={(e) => setSupplierRef(e.target.value)}
              placeholder="e.g. Bill #492"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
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
              className="px-5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold"
            >
              Record Expense
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
