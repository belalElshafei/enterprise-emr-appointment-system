import { describe, it, expect } from 'vitest';
import { generateSlots, mergeSlotsWithAppointments } from '../services/slot.service.js';

describe('Slot Generation Service', () => {
  const sampleSchedule = {
    slotDurationMinutes: 30,
    workingDays: [
      {
        day: 'monday',
        isActive: true,
        sessions: [
          { name: 'Morning', start: '09:00', end: '12:00' },
          { name: 'Evening', start: '13:00', end: '17:00' },
        ],
        breaks: [
          { name: 'Lunch Break', start: '12:00', end: '13:00' },
          { name: 'Tea Break', start: '15:00', end: '15:30' },
        ],
      },
      {
        day: 'sunday',
        isActive: false,
        sessions: [{ name: 'Morning', start: '10:00', end: '13:00' }],
        breaks: [],
      },
    ],
  };

  it('generates slots stepping by slotDuration without intersecting breaks', () => {
    // 2026-10-19 is a Monday
    const slots = generateSlots(sampleSchedule, '2026-10-19');

    expect(slots.length).toBeGreaterThan(0);

    // Verify morning slots: 09:00, 09:30, 10:00, 10:30, 11:00, 11:30 (6 slots)
    const morningSlots = slots.filter((s) => s.sessionName === 'Morning');
    expect(morningSlots).toHaveLength(6);
    expect(morningSlots[0]).toEqual({ start: '09:00', end: '09:30', sessionName: 'Morning' });
    expect(morningSlots[5]).toEqual({ start: '11:30', end: '12:00', sessionName: 'Morning' });

    // Verify lunch break (12:00-13:00) contains NO slots
    const lunchSlots = slots.filter((s) => s.start >= '12:00' && s.start < '13:00');
    expect(lunchSlots).toHaveLength(0);

    // Verify tea break (15:00-15:30) is excluded
    const teaSlot = slots.find((s) => s.start === '15:00');
    expect(teaSlot).toBeUndefined();

    // Verify afternoon slots:
    // 13:00, 13:30, 14:00, 14:30, (15:00 skipped), 15:30, 16:00, 16:30 -> 7 slots
    const eveningSlots = slots.filter((s) => s.sessionName === 'Evening');
    expect(eveningSlots).toHaveLength(7);
  });

  it('returns empty array for inactive or non-working days', () => {
    // 2026-10-18 is a Sunday
    const sundaySlots = generateSlots(sampleSchedule, '2026-10-18');
    expect(sundaySlots).toEqual([]);

    // Day not in schedule (e.g. Tuesday)
    const tuesdaySlots = generateSlots(sampleSchedule, '2026-10-20');
    expect(tuesdaySlots).toEqual([]);
  });

  it('ensures no slot exceeds the session end boundary', () => {
    const tightSchedule = {
      slotDurationMinutes: 45,
      workingDays: [
        {
          day: 'monday',
          isActive: true,
          sessions: [{ name: 'Single Session', start: '09:00', end: '10:00' }],
          breaks: [],
        },
      ],
    };

    // 09:00 - 09:45 fits; 09:45 - 10:30 exceeds 10:00 end boundary
    const slots = generateSlots(tightSchedule, '2026-10-19');
    expect(slots).toHaveLength(1);
    expect(slots[0]).toEqual({
      start: '09:00',
      end: '09:45',
      sessionName: 'Single Session',
    });
  });

  it('merges slots with booked appointments in memory correctly', () => {
    const generatedSlots = [
      { start: '09:00', end: '09:30', sessionName: 'Morning' },
      { start: '09:30', end: '10:00', sessionName: 'Morning' },
      { start: '10:00', end: '10:30', sessionName: 'Morning' },
    ];

    const bookedAppointments = [
      {
        _id: 'appt_123',
        slotStart: '09:30',
        status: 'SCHEDULED',
      },
      {
        _id: 'appt_cancelled',
        slotStart: '10:00',
        status: 'CANCELLED', // Cancelled should NOT block the slot
      },
    ];

    const futureDate = '2099-01-01';
    const merged = mergeSlotsWithAppointments(generatedSlots, bookedAppointments, futureDate);

    expect(merged[0].status).toBe('AVAILABLE');
    expect(merged[1].status).toBe('BOOKED');
    expect(merged[1].appointmentId).toBe('appt_123');
    expect(merged[2].status).toBe('AVAILABLE');
  });

  it('generates exact 15-minute stepping slots (09:00-10:00 => 09:00, 09:15, 09:30, 09:45)', () => {
    const schedule = {
      slotDurationMinutes: 15,
      workingDays: [
        {
          day: 'monday',
          isActive: true,
          sessions: [{ name: 'Morning', start: '09:00', end: '10:00' }],
          breaks: [],
        },
      ],
    };

    const slots = generateSlots(schedule, '2026-10-19');
    expect(slots.map((s) => s.start)).toEqual(['09:00', '09:15', '09:30', '09:45']);
    expect(slots.map((s) => s.end)).toEqual(['09:15', '09:30', '09:45', '10:00']);
  });

  it('generates exactly 3 slots for 09:00-09:50 @ 15min', () => {
    const schedule = {
      slotDurationMinutes: 15,
      workingDays: [
        {
          day: 'monday',
          isActive: true,
          sessions: [{ name: 'Morning', start: '09:00', end: '09:50' }],
          breaks: [],
        },
      ],
    };

    const slots = generateSlots(schedule, '2026-10-19');
    expect(slots).toHaveLength(3);
    expect(slots.map((s) => s.start)).toEqual(['09:00', '09:15', '09:30']);
  });

  it('guarantees slots never overlap each other', () => {
    const schedule = {
      slotDurationMinutes: 20,
      workingDays: [
        {
          day: 'monday',
          isActive: true,
          sessions: [{ name: 'Clinic Hours', start: '09:00', end: '11:00' }],
          breaks: [{ name: 'Short Break', start: '09:40', end: '10:00' }],
        },
      ],
    };

    const slots = generateSlots(schedule, '2026-10-19');
    for (let i = 0; i < slots.length - 1; i++) {
      expect(slots[i].end <= slots[i + 1].start).toBe(true);
    }
  });

  it('generates exactly 28 slots for 09:00-12:00 & 13:00-17:00 with break 12:00-13:00 @ 15min and none in 12:00-13:00', () => {
    const schedule = {
      slotDurationMinutes: 15,
      workingDays: [
        {
          day: 'monday',
          isActive: true,
          sessions: [
            { name: 'Morning Session', start: '09:00', end: '12:00' },
            { name: 'Afternoon Session', start: '13:00', end: '17:00' },
          ],
          breaks: [{ name: 'Lunch Break', start: '12:00', end: '13:00' }],
        },
      ],
    };

    const slots = generateSlots(schedule, '2026-10-19');
    // Morning: 3 hours * 4 = 12 slots (09:00 to 11:45)
    // Afternoon: 4 hours * 4 = 16 slots (13:00 to 16:45)
    // Total = 28 slots
    expect(slots).toHaveLength(28);

    // Verify none in 12:00-13:00
    const lunchBreakSlots = slots.filter((s) => s.start >= '12:00' && s.start < '13:00');
    expect(lunchBreakSlots).toHaveLength(0);
  });
});
