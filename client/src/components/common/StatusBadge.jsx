import React from 'react';

export const StatusBadge = ({ status }) => {
  const configs = {
    SCHEDULED: {
      label: 'Scheduled',
      classes: 'bg-sky-50 text-sky-700 ring-sky-600/20',
      dot: 'bg-sky-500',
    },
    ARRIVED: {
      label: 'Arrived',
      classes: 'bg-amber-50 text-amber-800 ring-amber-600/20',
      dot: 'bg-amber-500',
    },
    COMPLETED: {
      label: 'Completed',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
      dot: 'bg-emerald-500',
    },
    CANCELLED: {
      label: 'Cancelled',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
      dot: 'bg-rose-500',
    },
  };

  const config = configs[status] || {
    label: status,
    classes: 'bg-slate-50 text-slate-700 ring-slate-600/20',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${config.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
};
