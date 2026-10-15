import { describe, it, expect } from 'vitest';
import {
  ALLOWED_TRANSITIONS,
  validateStatusTransition,
} from '../services/appointment.service.js';
import { APPOINTMENT_STATUS } from '../config/constants.js';

describe('Appointment Status State Machine', () => {
  it('allows valid transitions from SCHEDULED', () => {
    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.ARRIVED)
    ).not.toThrow();

    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CANCELLED)
    ).not.toThrow();
  });

  it('allows valid transitions from ARRIVED', () => {
    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.ARRIVED, APPOINTMENT_STATUS.COMPLETED)
    ).not.toThrow();

    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.ARRIVED, APPOINTMENT_STATUS.CANCELLED)
    ).not.toThrow();
  });

  it('rejects invalid direct transitions', () => {
    // Cannot skip ARRIVED straight to COMPLETED from SCHEDULED
    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.COMPLETED)
    ).toThrow(/Invalid status transition/);

    // Terminal states cannot transition to anything
    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.SCHEDULED)
    ).toThrow(/Invalid status transition/);

    expect(() =>
      validateStatusTransition(APPOINTMENT_STATUS.CANCELLED, APPOINTMENT_STATUS.SCHEDULED)
    ).toThrow(/Invalid status transition/);
  });
});
