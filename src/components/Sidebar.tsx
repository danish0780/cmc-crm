import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  Wrench,
  Package,
  Receipt,
  DollarSign,
  MessageSquare,
  Upload,
  BarChart3,
  Settings,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { isAdmin } = useAuth();

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard, adminOnly: false },
    { label: 'Customers', path: '/customers', icon: Users, adminOnly: false },
    { label: 'Repair Jobs', path: '/repairs', icon: Wrench, adminOnly: false },
    { label: 'Inventory', path: '/inventory', icon: Package, adminOnly: false },
    { label: 'Billing & Invoices', path: '/billing', icon: Receipt, adminOnly: false },
    { label: 'Expenses', path: '/expenses', icon: DollarSign, adminOnly: true }, // ADMIN ONLY
    { label: 'WhatsApp Logs', path: '/whatsapp-logs', icon: MessageSquare, adminOnly: false },
    { label: 'Contact Import', path: '/contacts-import', icon: Upload, adminOnly: false },
    { label: 'Reports', path: '/reports', icon: BarChart3, adminOnly: true }, // ADMIN ONLY
    { label: 'Settings', path: '/settings', icon: Settings, adminOnly: false },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 bg-cmc-charcoal border-r border-cmc-border h-full flex-shrink-0 select-none">
      <div className="p-4 pb-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-cmc-muted px-3 py-1">
          Main Menu
        </div>
      </div>

      {/* Independently Scrollable Navigation Menu */}
      <nav className="flex-1 overflow-y-auto px-4 space-y-1 min-h-0">
        {navItems.map((item) => {
          if (item.adminOnly && !isAdmin) return null;

          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all ${
                  isActive
                    ? 'bg-cmc-red text-white shadow-md shadow-cmc-red/20 font-semibold'
                    : 'text-gray-300 hover:bg-cmc-card hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Permanently Anchored Footer Info Box */}
      <div className="p-4 pt-2 border-t border-cmc-border/40 mt-auto flex-shrink-0">
        <div className="p-3.5 rounded-xl bg-cmc-card/60 border border-cmc-border text-xs text-cmc-muted space-y-1">
          <div className="font-bold text-gray-200">CMC Mobile Care</div>
          <div>Wafi Plaza, Ratlam</div>
          <div className="text-cmc-red font-mono font-semibold">📞 70004 17142</div>
        </div>
      </div>
    </aside>
  );
};
