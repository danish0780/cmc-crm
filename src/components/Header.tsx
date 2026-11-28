import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import { HeaderDownloads } from './HeaderDownloads';
import { LogOut, User as UserIcon } from 'lucide-react';

export const Header: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-cmc-charcoal/95 backdrop-blur-md border-b border-cmc-border px-4 py-3 flex items-center justify-between">
      <Logo size="sm" showSubtext={false} />

      <div className="flex items-center gap-3">
        {/* Header Downloads dropdown button (Web: APK+EXE, Electron: APK only, Android: Hidden) */}
        <HeaderDownloads />

        {/* User Role Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cmc-card border border-cmc-border text-xs font-medium">
          <div className="p-1 rounded-lg bg-cmc-red/20 text-cmc-red">
            <UserIcon className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-bold text-white leading-none">{user?.name}</div>
            <div className="text-[10px] text-cmc-muted flex items-center gap-1 mt-0.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isAdmin ? 'bg-purple-400' : 'bg-blue-400'}`} />
              {user?.role}
            </div>
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={logout}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-950/40 border border-red-900/50 text-red-300 hover:bg-cmc-red hover:text-white transition-all text-xs font-semibold"
          title="Logout of session"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
