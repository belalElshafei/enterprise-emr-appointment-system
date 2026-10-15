import { Doctor } from '../models/doctor.model.js';
import { DoctorSchedule } from '../models/doctorSchedule.model.js';
import { Appointment } from '../models/appointment.model.js';
import { generateSlots, mergeSlotsWithAppointments } from '../services/slot.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACTIVE_APPOINTMENT_STATUSES } from '../config/constants.js';

export const getSlots = asyncHandler(async (req, res) => {
  const { doctorId, departmentId, date } = req.query;

  // Single Doctor Slots Query
  if (doctorId) {
    const doctor = await Doctor.findById(doctorId).populate('user', 'name');
    if (!doctor) {
      throw ApiError.notFound('Doctor not found');
    }

    const schedule = await DoctorSchedule.findOne({ doctor: doctorId });
    if (!schedule) {
      return ApiResponse.ok(res, 'No schedule found for this doctor', {
        doctorId,
        doctorName: doctor.user?.name,
        date,
        slots: [],
      });
    }

    // 1. Generate theoretical slots from weekly template
    const theoreticalSlots = generateSlots(schedule, date);

    // 2. Fetch that day's booked appointments in ONE single query
    const bookedAppointments = await Appointment.find({
      doctor: doctorId,
      date,
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    })
      .select('slotStart status')
      .lean();

    // 3. Merge in memory
    const slots = mergeSlotsWithAppointments(theoreticalSlots, bookedAppointments, date);

    return ApiResponse.ok(res, 'Slots retrieved successfully', {
      doctorId,
      doctorName: doctor.user?.name,
      slotDurationMinutes: schedule.slotDurationMinutes,
      date,
      slots,
    });
  }

  // Multi-Doctor by Department Query
  if (departmentId) {
    const doctors = await Doctor.find({ department: departmentId })
      .populate('user', 'name isActive')
      .lean();

    const activeDoctors = doctors.filter((d) => d.user?.isActive);
    const doctorIds = activeDoctors.map((d) => d._id);

    // Single query for schedules
    const schedules = await DoctorSchedule.find({ doctor: { $in: doctorIds } }).lean();
    const scheduleMap = new Map(schedules.map((s) => [String(s.doctor), s]));

    // Single query for all appointments across all doctors for this department/date
    const bookedAppointments = await Appointment.find({
      doctor: { $in: doctorIds },
      date,
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    })
      .select('doctor slotStart status')
      .lean();

    const apptMap = new Map();
    for (const appt of bookedAppointments) {
      const docKey = String(appt.doctor);
      if (!apptMap.has(docKey)) {
        apptMap.set(docKey, []);
      }
      apptMap.get(docKey).push(appt);
    }

    const results = activeDoctors.map((doc) => {
      const schedule = scheduleMap.get(String(doc._id));
      if (!schedule) {
        return {
          doctorId: doc._id,
          doctorName: doc.user?.name,
          specialization: doc.specialization,
          slots: [],
        };
      }

      const theoretical = generateSlots(schedule, date);
      const docAppts = apptMap.get(String(doc._id)) || [];
      const slots = mergeSlotsWithAppointments(theoretical, docAppts, date);

      return {
        doctorId: doc._id,
        doctorName: doc.user?.name,
        specialization: doc.specialization,
        slotDurationMinutes: schedule.slotDurationMinutes,
        slots,
      };
    });

    return ApiResponse.ok(res, 'Department doctor slots retrieved successfully', {
      departmentId,
      date,
      doctors: results,
    });
  }

  throw ApiError.badRequest('Either doctorId or departmentId must be provided with date');
});
