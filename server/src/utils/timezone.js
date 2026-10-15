import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore.js';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter.js';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import { env } from '../config/env.js';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);
dayjs.extend(customParseFormat);

export const getClinicTimezone = () => env.CLINIC_TIMEZONE;

export const nowClinic = () => {
  return dayjs().tz(env.CLINIC_TIMEZONE);
};

export const parseClinicDate = (dateStr) => {
  return dayjs.tz(dateStr, 'YYYY-MM-DD', env.CLINIC_TIMEZONE);
};

export const parseClinicDateTime = (dateStr, timeStr) => {
  return dayjs.tz(`${dateStr} ${timeStr}`, 'YYYY-MM-DD HH:mm', env.CLINIC_TIMEZONE);
};

export const getDayOfWeekName = (dateStr) => {
  const dt = parseClinicDate(dateStr);
  return dt.format('dddd').toLowerCase();
};

export const timeToMinutes = (timeStr) => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
};

export const minutesToTime = (totalMinutes) => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

export const isSlotInPast = (dateStr, slotStartTimeStr) => {
  const slotDateTime = parseClinicDateTime(dateStr, slotStartTimeStr);
  const now = nowClinic();
  return slotDateTime.isBefore(now);
};

export const isDateInPast = (dateStr) => {
  const targetDate = parseClinicDate(dateStr).startOf('day');
  const today = nowClinic().startOf('day');
  return targetDate.isBefore(today);
};

export { dayjs };
