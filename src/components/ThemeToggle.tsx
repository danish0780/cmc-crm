import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      id="theme-toggle-btn"
      onClick={toggleTheme}
      className={`flex items-center justify-center p-2 rounded-xl border transition-all duration-200 ${
        theme === 'dark'
          ? 'bg-cmc-card border-cmc-border text-amber-400 hover:text-amber-300 hover:border-amber-400/40 hover:bg-cmc-card-hover'
          : 'bg-cmc-card border-cmc-border text-blue-600 hover:text-blue-700 hover:border-blue-400/40 hover:bg-cmc-card-hover'
      } ${className}`}
      title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      aria-label="Toggle visual theme"
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4 transition-transform duration-200 rotate-0 hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 transition-transform duration-200 -rotate-12 hover:rotate-0" />
      )}
    </button>
  );
};
