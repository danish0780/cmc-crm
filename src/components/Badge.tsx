import React from 'react';
import { RepairStatus } from '../types';

interface BadgeProps {
  status: RepairStatus | 'UNPAID' | 'PARTIAL' | 'PAID' | 'ADMIN' | 'EMPLOYEE' | string;
}

export const StatusBadge: React.FC<BadgeProps> = ({ status }) => {
  let colorClasses = 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30';
  let label = status;

  switch (status) {
    case 'NOT_STARTED':
      colorClasses = 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30';
      label = 'Not Started';
      break;
    case 'IN_PROGRESS':
      colorClasses = 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30';
      label = 'In Progress';
      break;
    case 'DONE':
      colorClasses = 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
      label = 'Done';
      break;
    case 'UNPAID':
      colorClasses = 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30';
      label = 'Unpaid';
      break;
    case 'PARTIAL':
      colorClasses = 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30';
      label = 'Partial';
      break;
    case 'PAID':
      colorClasses = 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
      label = 'Paid';
      break;
    case 'ADMIN':
      colorClasses = 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30';
      label = 'Admin';
      break;
    case 'EMPLOYEE':
      colorClasses = 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30';
      label = 'Employee';
      break;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorClasses}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
};
