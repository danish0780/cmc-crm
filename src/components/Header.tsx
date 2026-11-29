import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import { HeaderDownloads } from './HeaderDownloads';
import { ThemeToggle } from './ThemeToggle';
import { LogOut, User as UserIcon, Menu } from 'lucide-react';

interface HeaderProps {
  onMenuToggle?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuToggle }) => {
  const { user, logout, isAdmin } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-cmc-charcoal/95 backdrop-blur-md border-b border-cmc-border px-3 sm:px-5 py-2.5 sm:py-3.5 pt-safe flex items-center justify-between transition-colors duration-150 flex-shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Mobile Menu Hamburger Button */}
        {onMenuToggle && (
          <button
            id="mobile-menu-toggle-btn"
            onClick={onMenuToggle}
            className="md:hidden p-2 rounded-xl border border-cmc-border bg-cmc-card text-cmc-text hover:bg-cmc-card-hover transition-colors flex-shrink-0"
            title="Open Full Navigation Menu"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5 text-cmc-red" />
          </button>
        )}
        <Logo size="md" showSubtext={false} />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Theme Switcher Toggle */}
        <ThemeToggle />

        {/* Header Downloads dropdown button (Web: APK+EXE, Electron: APK only, Android: Hidden) */}
        <HeaderDownloads />

        {/* User Role Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cmc-card border border-cmc-border text-xs font-medium">
          <div className="p-1 rounded-lg bg-cmc-red/20 text-cmc-red">
            <UserIcon className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-bold text-cmc-text leading-none">{user?.name}</div>
            <div className="text-[10px] text-cmc-muted flex items-center gap-1 mt-0.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isAdmin ? 'bg-purple-400' : 'bg-blue-400'}`} />
              {user?.role}
            </div>
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={logout}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-red-950/20 border border-red-800/40 text-red-600 dark:text-red-300 hover:bg-cmc-red hover:text-white transition-all text-xs font-semibold"
          title="Logout of session"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
