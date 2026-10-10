import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, Users, Wrench, Package, Receipt, BarChart3, Settings } from 'lucide-react';

export const MobileNav: React.FC = () => {
  const { isAdmin } = useAuth();

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard, adminOnly: false },
    { label: 'Customers', path: '/customers', icon: Users, adminOnly: false },
    { label: 'Repairs', path: '/repairs', icon: Wrench, adminOnly: false },
    { label: 'Inventory', path: '/inventory', icon: Package, adminOnly: false },
    { label: 'Billing', path: '/billing', icon: Receipt, adminOnly: false },
    ...(isAdmin ? [{ label: 'Reports', path: '/reports', icon: BarChart3, adminOnly: true }] : []),
    { label: 'Settings', path: '/settings', icon: Settings, adminOnly: false },
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-cmc-charcoal/95 backdrop-blur-md border-t border-cmc-border px-2 py-1.5 flex items-center justify-around">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium transition-all ${
                isActive ? 'text-cmc-red font-bold' : 'text-cmc-muted hover:text-white'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </div>
  );
};
