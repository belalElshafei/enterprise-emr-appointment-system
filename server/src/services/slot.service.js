import {
  timeToMinutes,
  minutesToTime,
  getDayOfWeekName,
  isSlotInPast,
  isDateInPast,
} from '../utils/timezone.js';
import { ACTIVE_APPOINTMENT_STATUSES } from '../config/constants.js';

/**
 * Checks if a time slot [slotStart, slotEnd] intersects with a break interval [breakStart, breakEnd].
 */
export const isSlotIntersectingBreak = (slotStartMin, slotEndMin, breakStartMin, breakEndMin) => {
  return slotStartMin < breakEndMin && slotEndMin > breakStartMin;
};

/**
 * Pure, unit-testable slot generator.
 * Steps slotDuration within each session.
 * Excludes slots that:
 * 1. exceed session end
 * 2. intersect any break
 * 3. fall on inactive/non-working days
 *
 * @param {Object} schedule - Doctor's schedule document/object
 * @param {string} date - Date in 'YYYY-MM-DD' format
 * @returns {Array<{ start: string, end: string, sessionName: string }>}
 */
export const generateSlots = (schedule, date) => {
  if (!schedule || !schedule.workingDays || !Array.isArray(schedule.workingDays)) {
    return [];
  }

  const slotDuration = Number(schedule.slotDurationMinutes) || 30;
  if (slotDuration <= 0) {
    return [];
  }

  const dayOfWeek = getDayOfWeekName(date);
  const daySchedule = schedule.workingDays.find(
    (d) => d.day.toLowerCase() === dayOfWeek.toLowerCase()
  );

  if (!daySchedule || !daySchedule.isActive) {
    return [];
  }

  // Pre-calculate breaks in minutes for quick intersection testing
  const breaksInMinutes = (daySchedule.breaks || []).map((b) => ({
    name: b.name,
    startMin: timeToMinutes(b.start),
    endMin: timeToMinutes(b.end),
  }));

  const slots = [];

  for (const session of daySchedule.sessions || []) {
    const sessionStartMin = timeToMinutes(session.start);
    const sessionEndMin = timeToMinutes(session.end);

    let currentSlotStartMin = sessionStartMin;

    while (currentSlotStartMin + slotDuration <= sessionEndMin) {
      const currentSlotEndMin = currentSlotStartMin + slotDuration;

      // Check if this slot overlaps/intersects any break interval
      const intersectsBreak = breaksInMinutes.some((b) =>
        isSlotIntersectingBreak(currentSlotStartMin, currentSlotEndMin, b.startMin, b.endMin)
      );

      if (!intersectsBreak) {
        slots.push({
          start: minutesToTime(currentSlotStartMin),
          end: minutesToTime(currentSlotEndMin),
          sessionName: session.name,
        });
      }

      currentSlotStartMin += slotDuration;
    }
  }

  return slots;
};

/**
 * Merges generated slots with that day's booked appointments in memory.
 * No per-slot DB queries.
 *
 * @param {Array} generatedSlots - List of { start, end, sessionName }
 * @param {Array} bookedAppointments - Active appointments for this doctor and date
 * @param {string} date - Date string 'YYYY-MM-DD'
 * @returns {Array<{ start: string, end: string, sessionName: string, status: string, appointmentId?: string }>}
 */
export const mergeSlotsWithAppointments = (generatedSlots, bookedAppointments, date) => {
  // Map booked slots by start time for O(1) lookup
  const bookedMap = new Map();
  for (const appt of bookedAppointments) {
    if (ACTIVE_APPOINTMENT_STATUSES.includes(appt.status)) {
      bookedMap.set(appt.slotStart, appt);
    }
  }

  const dateInPast = isDateInPast(date);

  return generatedSlots.map((slot) => {
    const isBooked = bookedMap.has(slot.start);
    const appt = bookedMap.get(slot.start);

    let status = 'AVAILABLE';

    if (isBooked) {
      status = 'BOOKED';
    } else if (dateInPast || isSlotInPast(date, slot.start)) {
      status = 'PAST';
    }

    return {
      start: slot.start,
      end: slot.end,
      sessionName: slot.sessionName,
      status,
      ...(isBooked && appt ? { appointmentId: String(appt._id) } : {}),
    };
  });
};
