import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import {
  Package,
  Search,
  Plus,
  AlertTriangle,
  ArrowUpDown,
  History,
  Tag,
} from 'lucide-react';
import { Part } from '../types';

export const Inventory: React.FC = () => {
  const { isAdmin } = useAuth();
  const [parts, setParts] = useState<Part[]>([]);
  const [valuation, setValuation] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    category: 'Screen',
    compatibleModels: '',
    quantity: '0',
    minThreshold: '2',
    purchasePrice: '0',
    sellingPrice: '0',
    supplierName: '',
    supplierPhone: '',
  });

  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustType, setAdjustType] = useState<'ADDITION' | 'REDUCTION'>('ADDITION');
  const [adjustReason, setAdjustReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchInventory();
    if (isAdmin) fetchValuation();
  }, [search, categoryFilter, lowStockFilter, isAdmin]);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/inventory', {
        params: { search, category: categoryFilter, lowStockOnly: lowStockFilter },
      });
      setParts(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchValuation = async () => {
    try {
      const res = await axios.get('/api/inventory/valuation');
      setValuation(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSavePart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      if (selectedPart) {
        await axios.put(`/api/inventory/${selectedPart.id}`, formData);
      } else {
        await axios.post('/api/inventory', formData);
      }
      setShowAddModal(false);
      fetchInventory();
      if (isAdmin) fetchValuation();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save spare part.');
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPart) return;

    try {
      await axios.post(`/api/inventory/${selectedPart.id}/adjust`, {
        adjustmentType: adjustType,
        quantity: Number(adjustQty),
        reason: adjustReason,
      });
      setShowAdjustModal(false);
      fetchInventory();
      if (isAdmin) fetchValuation();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to adjust stock.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Package className="w-6 h-6 text-cmc-red" />
            <span>Spare Parts Inventory</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Track screens, batteries, motherboard ICs, charging ports & stock movements
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => {
              setSelectedPart(null);
              setFormData({
                sku: '', name: '', category: 'Screen', compatibleModels: '',
                quantity: '0', minThreshold: '2', purchasePrice: '0', sellingPrice: '0',
                supplierName: '', supplierPhone: '',
              });
              setShowAddModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Spare Part</span>
          </button>
        )}
      </div>

      {/* ADMIN ONLY Valuation Summary Banner */}
      {isAdmin && valuation && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-purple-950/40 border border-purple-800/40 text-xs">
          <div>
            <span className="text-purple-300 block">Total Catalog SKUs</span>
            <span className="text-xl font-bold text-white">{valuation.total_skus} SKUs ({valuation.total_units} units)</span>
          </div>
          <div>
            <span className="text-purple-300 block">Total Purchase Valuation</span>
            <span className="text-xl font-bold text-white">₹{Number(valuation.total_purchase_valuation).toFixed(2)}</span>
          </div>
          <div>
            <span className="text-purple-300 block">Selling Valuation</span>
            <span className="text-xl font-bold text-emerald-400">₹{Number(valuation.total_selling_valuation).toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-cmc-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search parts by name, SKU, compatible models..."
            className="w-full bg-cmc-card border border-cmc-border rounded-xl py-2.5 pl-10 pr-4 text-xs text-white placeholder-cmc-muted focus:outline-none focus:border-cmc-red"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cmc-red"
        >
          <option value="">All Categories</option>
          <option value="Screen">Screen / Display</option>
          <option value="Battery">Battery</option>
          <option value="Charging Port">Charging Port / Flex</option>
          <option value="Motherboard IC">Motherboard IC / Chip</option>
          <option value="Glass">Display Glass</option>
          <option value="Camera">Camera Module</option>
          <option value="Back Panel">Back Panel / Body</option>
          <option value="Miscellaneous">Miscellaneous</option>
        </select>

        <button
          onClick={() => setLowStockFilter(!lowStockFilter)}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
            lowStockFilter
              ? 'bg-amber-950/60 border-amber-800 text-amber-300'
              : 'bg-cmc-card border-cmc-border text-cmc-muted hover:text-white'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span>Low Stock Only</span>
        </button>
      </div>

      {/* Parts Table */}
      <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cmc-charcoal text-cmc-muted border-b border-cmc-border uppercase tracking-wider font-bold">
              <tr>
                <th className="p-4">Part Name</th>
                <th className="p-4">Category</th>
                <th className="p-4">Compatible Models</th>
                <th className="p-4">Stock Qty</th>
                {isAdmin && <th className="p-4">Purchase Price</th>}
                <th className="p-4">Selling Price</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cmc-border/60">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="p-8 text-center text-cmc-muted">
                    Loading inventory parts...
                  </td>
                </tr>
              ) : parts.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="p-8 text-center text-cmc-muted">
                    No parts found matching filters.
                  </td>
                </tr>
              ) : (
                parts.map((part) => (
                  <tr key={part.id} className="hover:bg-cmc-card-hover transition-colors">
                    <td className="p-4 font-bold text-white">
                      {part.name}
                      {part.sku && <div className="text-[10px] text-cmc-muted font-mono">{part.sku}</div>}
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-md bg-cmc-charcoal border border-cmc-border text-gray-300">
                        {part.category}
                      </span>
                    </td>
                    <td className="p-4 text-cmc-muted max-w-[150px] truncate">{part.compatible_models || 'Universal'}</td>
                    <td className="p-4 font-mono font-bold">
                      <span className={part.quantity <= part.min_threshold ? 'text-amber-400' : 'text-emerald-400'}>
                        {part.quantity} units
                      </span>
                      {part.quantity <= part.min_threshold && (
                        <div className="text-[10px] text-amber-500 font-semibold">Low Stock (Min {part.min_threshold})</div>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="p-4 font-mono text-purple-300">₹{Number(part.purchase_price).toFixed(2)}</td>
                    )}
                    <td className="p-4 font-mono text-white">₹{Number(part.selling_price).toFixed(2)}</td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          setSelectedPart(part);
                          setShowAdjustModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-cmc-charcoal border border-cmc-border text-xs font-semibold text-gray-300 hover:text-white"
                      >
                        Adjust Stock
                      </button>

                      {isAdmin && (
                        <button
                          onClick={() => {
                            setSelectedPart(part);
                            setFormData({
                              sku: part.sku || '',
                              name: part.name,
                              category: part.category,
                              compatibleModels: part.compatible_models || '',
                              quantity: String(part.quantity),
                              minThreshold: String(part.min_threshold),
                              purchasePrice: String(part.purchase_price || 0),
                              sellingPrice: String(part.selling_price),
                              supplierName: part.supplier_name || '',
                              supplierPhone: part.supplier_phone || '',
                            });
                            setShowAddModal(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cmc-red/20 border border-cmc-red/40 text-xs font-semibold text-cmc-red hover:bg-cmc-red hover:text-white"
                        >
                          Edit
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

      {/* Add / Edit Part Modal (Admin Only) */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={selectedPart ? 'Edit Spare Part' : 'Add New Spare Part'}
      >
        <form onSubmit={handleSavePart} className="space-y-4 text-xs">
          {error && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200">{error}</div>}

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Part Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Samsung M31 OLED Display Screen"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              >
                <option value="Screen">Screen / Display</option>
                <option value="Battery">Battery</option>
                <option value="Charging Port">Charging Port</option>
                <option value="Motherboard IC">Motherboard IC</option>
                <option value="Glass">Display Glass</option>
                <option value="Camera">Camera</option>
                <option value="Back Panel">Back Panel</option>
                <option value="Miscellaneous">Miscellaneous</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">SKU / Code</label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                placeholder="e.g. SCR-SAM-M31"
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Compatible Models</label>
            <input
              type="text"
              value={formData.compatibleModels}
              onChange={(e) => setFormData({ ...formData, compatibleModels: e.target.value })}
              placeholder="e.g. Samsung M31, M31s, F41"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Initial Qty</label>
              <input
                type="number"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Min Alert Threshold</label>
              <input
                type="number"
                value={formData.minThreshold}
                onChange={(e) => setFormData({ ...formData, minThreshold: e.target.value })}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Purchase Price (₹) [Admin Only]</label>
              <input
                type="number"
                value={formData.purchasePrice}
                onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-300 mb-1">Selling Price (₹)</label>
              <input
                type="number"
                value={formData.sellingPrice}
                onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              />
            </div>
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
              Save Part
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={showAdjustModal}
        onClose={() => setShowAdjustModal(false)}
        title={`Adjust Stock: ${selectedPart?.name || ''}`}
      >
        <form onSubmit={handleAdjustStock} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-gray-300 mb-1">Adjustment Action</label>
            <select
              value={adjustType}
              onChange={(e) => setAdjustType(e.target.value as any)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
            >
              <option value="ADDITION">Purchase Addition (+)</option>
              <option value="REDUCTION">Manual Stock Reduction (-)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Quantity Units</label>
            <input
              type="number"
              min="1"
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-300 mb-1">Reason / Note</label>
            <input
              type="text"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="e.g. New stock purchased from supplier, damaged stock"
              className="w-full bg-cmc-charcoal border border-cmc-border rounded-xl p-2.5 text-sm text-white"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setShowAdjustModal(false)}
              className="px-4 py-2 rounded-xl bg-cmc-charcoal border border-cmc-border text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white font-bold"
            >
              Confirm Stock Adjustment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
