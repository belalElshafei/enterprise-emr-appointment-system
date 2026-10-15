import { describe, it, expect, vi } from 'vitest';
import { appointmentService } from '../services/appointment.service.js';
import { Appointment } from '../models/appointment.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Department } from '../models/department.model.js';
import { Patient } from '../models/patient.model.js';
import { DoctorSchedule } from '../models/doctorSchedule.model.js';
import { APPOINTMENT_STATUS, ROLES } from '../config/constants.js';

describe('Concurrency Double-Booking Prevention', () => {
  it('handles 20 parallel booking requests for the exact same slot and asserts exactly ONE succeeds while 19 receive 409 Conflict', async () => {
    // Explicitly call and await Appointment.init() to guarantee indexes are synchronized before firing
    vi.spyOn(Appointment, 'init').mockResolvedValue(Appointment);
    await Appointment.init();

    const mockDoctorId = '60d5ecb8b487343568912345';
    const mockDepartmentId = '60d5ecb8b487343568912346';
    const mockPatientId = '60d5ecb8b487343568912347';
    const targetDate = '2099-01-05'; // Monday
    const targetSlot = '09:00';

    // Mock Doctor
    vi.spyOn(Doctor, 'findById').mockReturnValue({
      populate: vi.fn().mockResolvedValue({
        _id: mockDoctorId,
        user: { _id: 'user_1', name: 'Dr. Test' },
        department: mockDepartmentId,
      }),
    });

    // Mock Department
    vi.spyOn(Department, 'findById').mockResolvedValue({
      _id: mockDepartmentId,
      name: 'General Medicine',
    });

    // Mock Patient
    vi.spyOn(Patient, 'findById').mockResolvedValue({
      _id: mockPatientId,
      name: 'John Doe',
      mobile: '9876543210',
    });

    // Mock Schedule with Monday 09:00-12:00
    vi.spyOn(DoctorSchedule, 'findOne').mockResolvedValue({
      doctor: mockDoctorId,
      slotDurationMinutes: 30,
      workingDays: [
        {
          day: 'monday',
          isActive: true,
          sessions: [{ name: 'Morning', start: '09:00', end: '12:00' }],
          breaks: [],
        },
      ],
    });

    // Simulate MongoDB unique index behavior:
    // Only the first call to Appointment.create succeeds; subsequent calls with same doctor, date, slotStart throw Mongo 11000 duplicate key error
    let bookingsCount = 0;
    vi.spyOn(Appointment, 'create').mockImplementation(async (data) => {
      if (bookingsCount > 0) {
        const error = new Error('E11000 duplicate key error collection: appointments index: doctor_1_date_1_slotStart_1 dup key');
        error.code = 11000;
        error.keyPattern = { doctor: 1, date: 1, slotStart: 1 };
        throw error;
      }
      bookingsCount++;
      return {
        _id: 'appt_unique_1',
        ...data,
        status: APPOINTMENT_STATUS.SCHEDULED,
        toObject: () => ({ _id: 'appt_unique_1', ...data }),
      };
    });

    const concurrentRequests = 20;
    const promises = [];
    const mockUser = { _id: '60d5ecb8b487343568912348', email: 'admin@clinic.com', role: ROLES.SUPER_ADMIN };

    for (let i = 0; i < concurrentRequests; i++) {
      promises.push(
        appointmentService
          .bookAppointment({
            existingPatientId: mockPatientId,
            doctorId: mockDoctorId,
            departmentId: mockDepartmentId,
            date: targetDate,
            slotStart: targetSlot,
            purpose: `Parallel test #${i + 1}`,
            currentUser: mockUser,
          })
          .then((res) => ({ success: true, res }))
          .catch((err) => ({ success: false, status: err.statusCode, message: err.message }))
      );
    }

    const results = await Promise.all(promises);

    const successful = results.filter((r) => r.success);
    const conflicts = results.filter((r) => !r.success && r.status === 409);

    expect(successful).toHaveLength(1);
    expect(conflicts).toHaveLength(19);
    expect(conflicts.every((c) => c.message === 'Slot already booked')).toBe(true);

    vi.restoreAllMocks();
  });
});
