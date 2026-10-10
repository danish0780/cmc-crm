import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtext?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', showSubtext = true }) => {
  const iconSizes = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-3xl',
  };

  return (
    <div className="flex items-center gap-3 select-none">
      <div className={`relative flex items-center justify-center font-extrabold bg-cmc-charcoal border border-cmc-border rounded-xl shadow-lg ${iconSizes[size]}`}>
        {/* Red Swoosh Accent Overlay */}
        <div className="absolute inset-0 bg-gradient-to-tr from-cmc-red/20 to-transparent rounded-xl pointer-events-none" />
        <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cmc-red rounded-full shadow-[0_0_8px_#E30613]" />
        <span className="text-white tracking-widest font-mono">CMC</span>
      </div>

      <div className="flex flex-col">
        <div className={`font-black tracking-tight flex items-center gap-1 ${textSizes[size]}`}>
          <span className="text-white">COMPLETE</span>
          <span className="text-cmc-red">MOBILE</span>
          <span className="text-gray-300">CARE</span>
        </div>
        {showSubtext && (
          <span className="text-[10px] uppercase tracking-wider text-cmc-muted font-medium">
            Repair & Service CRM • Ratlam
          </span>
        )}
      </div>
    </div>
  );
};
