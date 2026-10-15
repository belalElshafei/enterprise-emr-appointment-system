import React, { memo } from 'react';
import { Clock, CheckCircle2, Lock, History } from 'lucide-react';

/**
 * Individual memoized SlotCell to avoid unnecessary re-renders when parent state changes.
 */
export const SlotCell = memo(({ slot, onSelectSlot, isSelected }) => {
  const { start, end, status } = slot;

  const isAvailable = status === 'AVAILABLE';
  const isBooked = status === 'BOOKED';
  const isPast = status === 'PAST';

  let cardStyle =
    'relative flex flex-col items-center justify-center p-3.5 rounded-xl border transition-all text-center ';

  if (isSelected) {
    cardStyle += 'border-sky-600 bg-sky-50 ring-2 ring-sky-600 shadow-md text-sky-900 cursor-pointer';
  } else if (isAvailable) {
    cardStyle +=
      'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100/70 hover:border-emerald-400 text-emerald-950 cursor-pointer hover:shadow-sm';
  } else if (isBooked) {
    cardStyle += 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed opacity-80';
  } else if (isPast) {
    cardStyle += 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed opacity-60';
  }

  const handleClick = () => {
    if (isAvailable && onSelectSlot) {
      onSelectSlot(slot);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!isAvailable}
      className={cardStyle}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold">
        <Clock className="w-3.5 h-3.5" />
        <span>{start} - {end}</span>
      </div>

      <div className="mt-2 text-[11px] font-medium flex items-center gap-1">
        {isAvailable && (
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <CheckCircle2 className="w-3 h-3" /> Available
          </span>
        )}
        {isBooked && (
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Lock className="w-3 h-3" /> Booked
          </span>
        )}
        {isPast && (
          <span className="inline-flex items-center gap-1 text-slate-400">
            <History className="w-3 h-3" /> Past
          </span>
        )}
      </div>
    </button>
  );
});

SlotCell.displayName = 'SlotCell';

export const SlotGrid = ({ slots = [], selectedSlot, onSelectSlot }) => {
  if (slots.length === 0) {
    return (
      <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl">
        <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-600">No slots available for this date</p>
        <p className="text-xs text-slate-400 mt-1">
          The doctor might not have working hours configured for this day.
        </p>
      </div>
    );
  }

  // Group slots by session for clean layout
  const sessionGroups = slots.reduce((acc, slot) => {
    const session = slot.sessionName || 'General';
    if (!acc[session]) acc[session] = [];
    acc[session].push(slot);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(sessionGroups).map(([sessionName, sessionSlots]) => (
        <div key={sessionName}>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-sky-500" />
            {sessionName} ({sessionSlots.filter((s) => s.status === 'AVAILABLE').length} available)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {sessionSlots.map((slot) => (
              <SlotCell
                key={slot.start}
                slot={slot}
                isSelected={selectedSlot?.start === slot.start}
                onSelectSlot={onSelectSlot}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
