import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Calendar,
  Sparkles,
  MessageSquare,
  Users,
  Send,
  CheckCircle2,
  Copy,
  Clock,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { Customer } from '../types';

interface Festival {
  id: string;
  name: string;
  dateStr: string;
  category: 'FESTIVAL' | 'NATIONAL' | 'CUSTOM';
  defaultGreeting: string;
}

const UPCOMING_FESTIVALS: Festival[] = [
  {
    id: 'diwali',
    name: 'Diwali (Deepawali)',
    dateStr: 'Festival of Lights',
    category: 'FESTIVAL',
    defaultGreeting: 'Wishing you and your family a very Happy and Prosperous Diwali! May this festival bring peace, prosperity, and good health to you.',
  },
  {
    id: 'eid',
    name: 'Eid-ul-Fitr / Eid-ul-Adha',
    dateStr: 'Joyous Celebration',
    category: 'FESTIVAL',
    defaultGreeting: 'Eid Mubarak to you and your loved ones! Wishing you peace, joy, and blessings on this auspicious occasion.',
  },
  {
    id: 'holi',
    name: 'Holi',
    dateStr: 'Festival of Colors',
    category: 'FESTIVAL',
    defaultGreeting: 'Wishing you a very vibrant and colorful Holi! May your life be filled with happiness and sweet celebrations.',
  },
  {
    id: 'new_year',
    name: 'New Year',
    dateStr: '1st January',
    category: 'NATIONAL',
    defaultGreeting: 'Happy New Year! We thank you for being a valued customer of CMC Complete Mobile Care and look forward to serving you with excellence.',
  },
  {
    id: 'independence_day',
    name: 'Independence Day / Republic Day',
    dateStr: 'National Holiday',
    category: 'NATIONAL',
    defaultGreeting: 'Happy Independence Day to you and your family! Proudly serving Ratlam with trusted mobile care.',
  },
  {
    id: 'custom',
    name: 'Special Customer Appreciation',
    dateStr: 'Anytime Promotion',
    category: 'CUSTOM',
    defaultGreeting: 'Thank you for choosing CMC Complete Mobile Care! We appreciate your trust in us for all your smartphone needs.',
  },
];

export const Campaigns: React.FC = () => {
  const [selectedFestival, setSelectedFestival] = useState<Festival>(UPCOMING_FESTIVALS[0]);
  const [customMessage, setCustomMessage] = useState(UPCOMING_FESTIVALS[0].defaultGreeting);
  const [offerText, setOfferText] = useState('Special Festival Offer: Free tempered glass with any major repair this week!');
  const [includeOffer, setIncludeOffer] = useState(true);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sentRecords, setSentRecords] = useState<Record<number, boolean>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/customers?limit=150');
      setCustomers(res.data.customers || []);
    } catch (err) {
      console.error('Failed to load customers for campaign:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFestival = (fest: Festival) => {
    setSelectedFestival(fest);
    setCustomMessage(fest.defaultGreeting);
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone.includes(searchTerm)
  );

  const buildMessage = (customerName: string) => {
    let msg = `Hello ${customerName},\n\n${customMessage}\n`;
    if (includeOffer && offerText.trim()) {
      msg += `\n🎁 ${offerText.trim()}\n`;
    }
    msg += `\nWarm Regards,\nCMC Complete Mobile Care\nWafi Plaza, Ratlam\nPhone: 70004 17142`;
    return msg;
  };

  const handleOpenWhatsApp = (customer: Customer) => {
    const cleanPhone = customer.phone.replace(/[^\d]/g, '').slice(-10);
    const msg = buildMessage(customer.name);
    const url = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
    setSentRecords(prev => ({ ...prev, [customer.id]: true }));
  };

  const handleCopyMessage = (customer: Customer) => {
    const msg = buildMessage(customer.name);
    navigator.clipboard.writeText(msg);
    setCopiedId(customer.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-cmc-text flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-500" />
            <span>Festival & Customer Engagement Manager</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Build and dispatch respectful festive greetings, offers, and appreciation messages via WhatsApp
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Festival Selector & Template Builder */}
        <div className="lg:col-span-1 space-y-4">
          <div className="p-4 rounded-2xl bg-cmc-card border border-cmc-border shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-cmc-text flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cmc-red" />
              <span>Select Occasion / Festival</span>
            </h3>

            <div className="space-y-2">
              {UPCOMING_FESTIVALS.map(fest => (
                <div
                  key={fest.id}
                  onClick={() => handleSelectFestival(fest)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                    selectedFestival.id === fest.id
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 font-semibold text-slate-900 dark:text-white'
                      : 'border-cmc-border bg-cmc-card hover:border-slate-300 dark:hover:border-slate-700 text-cmc-text'
                  }`}
                >
                  <div>
                    <span className="block text-xs font-bold">{fest.name}</span>
                    <span className="text-[10px] text-cmc-muted">{fest.dateStr}</span>
                  </div>
                  {selectedFestival.id === fest.id && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
              ))}
            </div>

            {/* Template editor */}
            <div className="pt-2 border-t border-cmc-border space-y-3">
              <div>
                <label className="block text-xs font-semibold text-cmc-text uppercase tracking-wider mb-1">
                  Greeting Message Body
                </label>
                <textarea
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  rows={3}
                  className="cmc-input text-xs resize-y"
                  placeholder="Greeting text..."
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-cmc-text cursor-pointer mb-1.5">
                  <input
                    type="checkbox"
                    checked={includeOffer}
                    onChange={(e) => setIncludeOffer(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500/20 border-slate-300"
                  />
                  <span>Attach Promotional Offer / Note</span>
                </label>
                {includeOffer && (
                  <input
                    type="text"
                    value={offerText}
                    onChange={(e) => setOfferText(e.target.value)}
                    placeholder="e.g. Free tempered glass or diagnostic..."
                    className="cmc-input text-xs"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Customer List & WhatsApp Link Generation */}
        <div className="lg:col-span-2 space-y-4">
          <div className="p-4 rounded-2xl bg-cmc-card border border-cmc-border shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-cmc-text flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Target Customer Recipients</span>
                </h3>
                <p className="text-[11px] text-cmc-muted mt-0.5">
                  Click &ldquo;Open WhatsApp&rdquo; to launch chat with prefilled personalized message. Zero automated spam.
                </p>
              </div>

              {/* Filter */}
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter name or phone..."
                  className="cmc-input text-xs"
                />
              </div>
            </div>

            {/* Recipients Table */}
            <div className="border border-cmc-border rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800/80 border-b border-cmc-border text-cmc-muted uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Mobile Number</th>
                    <th className="py-2.5 px-3">Total Visits</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cmc-border">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-cmc-muted">
                        Loading customer directory...
                      </td>
                    </tr>
                  ) : filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-cmc-muted">
                        No customers match filter
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map(c => {
                      const isSent = !!sentRecords[c.id];
                      return (
                        <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-cmc-text">
                            {c.name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-cmc-muted">
                            {c.phone}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {c.total_repairs || 0} repairs
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(c)}
                                className="px-2.5 py-1 rounded-lg border border-cmc-border hover:bg-slate-100 dark:hover:bg-slate-800 text-cmc-text transition-colors flex items-center gap-1 text-[11px]"
                                title="Copy message to clipboard"
                              >
                                <Copy className="w-3 h-3" />
                                <span>{copiedId === c.id ? 'Copied!' : 'Copy'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenWhatsApp(c)}
                                className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 text-[11px] ${
                                  isSent
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                                }`}
                              >
                                <MessageSquare className="w-3 h-3" />
                                <span>{isSent ? 'Sent ✓' : 'Open WhatsApp'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
