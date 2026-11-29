import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import {
  LayoutDashboard,
  Users,
  Wrench,
  Package,
  Receipt,
  DollarSign,
  MessageSquare,
  Sparkles,
  Upload,
  BarChart3,
  Settings,
  X
} from 'lucide-react';

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onMobileClose }) => {
  const { isAdmin } = useAuth();
  const location = useLocation();

  // Auto-close mobile drawer on route navigation
  useEffect(() => {
    if (mobileOpen && onMobileClose) {
      onMobileClose();
    }
  }, [location.pathname]);

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard, adminOnly: false },
    { label: 'Customers', path: '/customers', icon: Users, adminOnly: false },
    { label: 'Repair Jobs', path: '/repairs', icon: Wrench, adminOnly: false },
    { label: 'Inventory', path: '/inventory', icon: Package, adminOnly: false },
    { label: 'Billing & Invoices', path: '/billing', icon: Receipt, adminOnly: false },
    { label: 'Expenses', path: '/expenses', icon: DollarSign, adminOnly: true }, // ADMIN ONLY
    { label: 'Campaigns & Festivals', path: '/campaigns', icon: Sparkles, adminOnly: false },
    { label: 'WhatsApp Logs', path: '/whatsapp-logs', icon: MessageSquare, adminOnly: false },
    { label: 'Contact Import', path: '/contacts-import', icon: Upload, adminOnly: false },
    { label: 'Reports', path: '/reports', icon: BarChart3, adminOnly: true }, // ADMIN ONLY
    { label: 'Settings', path: '/settings', icon: Settings, adminOnly: false },
  ];

  const sidebarContent = (
    <aside className="flex flex-col w-64 bg-cmc-card border-r border-cmc-border h-full flex-shrink-0 select-none transition-colors duration-150 pt-safe pb-safe shadow-2xl md:shadow-none">
      <div className="px-4 py-3 flex items-center justify-between border-b border-cmc-border">
        {mobileOpen ? (
          <>
            <Logo size="sm" showSubtext={false} />
            <button
              onClick={onMobileClose}
              className="p-1 rounded-lg border border-cmc-border text-cmc-muted hover:text-cmc-text hover:bg-cmc-card-hover transition-colors"
              aria-label="Close Navigation Drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-cmc-red" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-cmc-muted">
              Navigation
            </span>
          </div>
        )}
      </div>

      {/* Independently Scrollable Navigation Menu with clean SaaS spacing */}
      <nav className="flex-1 overflow-y-auto p-2.5 space-y-1 min-h-0">
        {navItems.map((item) => {
          if (item.adminOnly && !isAdmin) return null;

          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-xs sm:text-[13px] transition-all ${
                  isActive
                    ? 'bg-cmc-red text-white shadow-sm shadow-cmc-red/20 font-semibold'
                    : 'text-cmc-muted hover:bg-cmc-card-hover hover:text-cmc-text'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
              {item.adminOnly && (
                <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/30 font-semibold">
                  Admin
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Permanently Anchored Footer Info Box */}
      <div className="p-3 border-t border-cmc-border mt-auto flex-shrink-0">
        <div className="p-2.5 rounded-lg bg-cmc-card-hover border border-cmc-border text-[11px] text-cmc-muted space-y-0.5">
          <div className="font-semibold text-cmc-text">CMC Mobile Care</div>
          <div>Wafi Plaza, Ratlam</div>
          <div className="text-cmc-red font-mono font-medium">📞 70004 17142</div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <div className="hidden md:block h-full">
        {sidebarContent}
      </div>

      {/* Mobile Drawer Overlay & Slideout */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
            onClick={onMobileClose}
          />
          {/* Drawer content */}
          <div className="relative z-10 h-full shadow-2xl animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
