import React from 'react';
import { useTheme } from '../context/ThemeContext';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtext?: boolean;
  className?: string;
  layout?: 'horizontal' | 'vertical';
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showSubtext = true,
  className = '',
  layout = 'horizontal',
}) => {
  const { theme } = useTheme();

  // Substantial, prominent sizing options
  // Header on desktop/tablet uses 'md' (w-12 h-12 to w-14 h-14)
  // Header on mobile uses 'sm' (w-10 h-10)
  // Login / Showcase uses 'xl' or 'lg' (w-20 h-20 to w-28 h-28)
  const imgSizes = {
    sm: 'w-9 h-9 sm:w-11 sm:h-11',
    md: 'w-11 h-11 sm:w-14 sm:h-14 md:w-14 md:h-14',
    lg: 'w-16 h-16 sm:w-20 sm:h-20',
    xl: 'w-24 h-24 sm:w-28 sm:h-28',
  };

  const textSizes = {
    sm: 'text-sm sm:text-base tracking-tight',
    md: 'text-base sm:text-lg md:text-xl tracking-tight',
    lg: 'text-xl sm:text-2xl tracking-tight',
    xl: 'text-2xl sm:text-3xl tracking-tight',
  };

  const subtextSizes = {
    sm: 'text-[9px] sm:text-[10px]',
    md: 'text-[10px] sm:text-[11px]',
    lg: 'text-xs',
    xl: 'text-xs sm:text-sm',
  };

  // Rule 1 & 2: Website Light Theme uses cmc-logo-light.png, Dark Theme uses cmc-logo-dark.png
  const logoSrc = theme === 'light' ? '/branding/cmc-logo-light.png' : '/branding/cmc-logo-dark.png';

  const isVertical = layout === 'vertical';

  return (
    <div
      className={`flex ${
        isVertical ? 'flex-col items-center text-center' : 'items-center'
      } gap-2.5 sm:gap-3.5 select-none ${className}`}
    >
      {/* Official CMC Logo Container */}
      <div className="relative flex-shrink-0 flex items-center justify-center p-0.5 rounded-2xl bg-slate-100/60 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-md">
        <img
          src={logoSrc}
          alt="CMC Complete Mobile Care"
          className={`object-contain rounded-xl flex-shrink-0 transition-all duration-200 ${imgSizes[size]}`}
        />
      </div>

      {/* Brand Typography */}
      <div className={`flex flex-col min-w-0 ${isVertical ? 'items-center mt-1' : 'justify-center'}`}>
        <div className={`font-black flex items-center gap-1.5 leading-none ${textSizes[size]}`}>
          <span className="text-slate-900 dark:text-white font-extrabold tracking-tight">
            COMPLETE
          </span>
          <span className="text-[#E30613] font-black tracking-tight">
            MOBILE
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-bold tracking-tight">
            CARE
          </span>
        </div>
        {showSubtext && (
          <span
            className={`uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold mt-1 truncate ${subtextSizes[size]}`}
          >
            Repair & Service CRM • Ratlam
          </span>
        )}
      </div>
    </div>
  );
};
