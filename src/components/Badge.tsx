import React from 'react';
import { RepairStatus } from '../types';

interface BadgeProps {
  status: RepairStatus | 'UNPAID' | 'PARTIAL' | 'PAID' | 'ADMIN' | 'EMPLOYEE' | string;
}

export const StatusBadge: React.FC<BadgeProps> = ({ status }) => {
  let colorClasses = 'bg-gray-800 text-gray-300 border-gray-700';
  let label = status;

  switch (status) {
    case 'NOT_STARTED':
      colorClasses = 'bg-amber-950/60 text-amber-300 border-amber-800/60';
      label = 'Not Started';
      break;
    case 'IN_PROGRESS':
      colorClasses = 'bg-blue-950/60 text-blue-300 border-blue-800/60';
      label = 'In Progress';
      break;
    case 'DONE':
      colorClasses = 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60';
      label = 'Done';
      break;
    case 'UNPAID':
      colorClasses = 'bg-rose-950/60 text-rose-300 border-rose-800/60';
      label = 'Unpaid';
      break;
    case 'PARTIAL':
      colorClasses = 'bg-orange-950/60 text-orange-300 border-orange-800/60';
      label = 'Partial';
      break;
    case 'PAID':
      colorClasses = 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60';
      label = 'Paid';
      break;
    case 'ADMIN':
      colorClasses = 'bg-purple-950/60 text-purple-300 border-purple-800/60';
      label = 'Admin';
      break;
    case 'EMPLOYEE':
      colorClasses = 'bg-slate-800 text-slate-300 border-slate-700';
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
