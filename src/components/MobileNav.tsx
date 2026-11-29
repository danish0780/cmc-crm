import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Wrench, Package, Receipt, MoreHorizontal } from 'lucide-react';

interface MobileNavProps {
  onMoreClick: () => void;
  isMoreOpen?: boolean;
}

export const MobileNav: React.FC<MobileNavProps> = ({ onMoreClick, isMoreOpen = false }) => {
  // Primary 5 mobile tabs + More (All Menus) button
  const primaryTabs = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Repairs', path: '/repairs', icon: Wrench },
    { label: 'Customers', path: '/customers', icon: Users },
    { label: 'Billing', path: '/billing', icon: Receipt },
    { label: 'Inventory', path: '/inventory', icon: Package },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-cmc-card/95 backdrop-blur-md border-t border-cmc-border px-1 py-1 pb-safe flex items-center justify-around transition-colors duration-150 shadow-lg">
      {primaryTabs.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center min-w-[54px] min-h-[46px] py-1 px-1 rounded-xl text-[10px] font-medium transition-all ${
                isActive
                  ? 'text-cmc-red font-bold bg-cmc-red/10'
                  : 'text-cmc-muted hover:text-cmc-text hover:bg-cmc-card-hover'
              }`
            }
          >
            <Icon className="w-5 h-5 flex-shrink-0" />
            <span className="truncate max-w-[58px] mt-0.5 leading-tight">{item.label}</span>
          </NavLink>
        );
      })}

      {/* 'All Menus / More' button */}
      <button
        id="mobile-more-menu-btn"
        onClick={onMoreClick}
        aria-label="Open All Menus Drawer"
        className={`flex flex-col items-center justify-center min-w-[54px] min-h-[46px] py-1 px-1 rounded-xl text-[10px] font-medium transition-all ${
          isMoreOpen
            ? 'text-cmc-red font-bold bg-cmc-red/10'
            : 'text-cmc-muted hover:text-cmc-text hover:bg-cmc-card-hover'
        }`}
      >
        <MoreHorizontal className="w-5 h-5 flex-shrink-0" />
        <span className="truncate max-w-[58px] mt-0.5 leading-tight">All Menus</span>
      </button>
    </nav>
  );
};
