import { Doctor } from '../models/doctor.model.js';
import { DoctorSchedule } from '../models/doctorSchedule.model.js';
import { ApiError } from '../utils/ApiError.js';
import { auditService } from './audit.service.js';
import { AUDIT_ACTIONS } from '../config/constants.js';

class DoctorService {
  async getDoctors({ departmentId, search }) {
    const query = {};

    if (departmentId) {
      query.department = departmentId;
    }

    const doctors = await Doctor.find(query)
      .populate('user', 'name email isActive')
      .populate('department', 'name')
      .lean();

    // In-memory filter for name if search term is provided
    let filtered = doctors.filter((doc) => doc.user && doc.user.isActive);

    if (search) {
      const term = search.toLowerCase();
      filtered = filtered.filter(
        (doc) =>
          doc.user?.name.toLowerCase().includes(term) ||
          doc.specialization?.toLowerCase().includes(term)
      );
    }

    return filtered.map((doc) => ({
      id: doc._id,
      name: doc.user?.name,
      email: doc.user?.email,
      department: doc.department ? { id: doc.department._id, name: doc.department.name } : null,
      specialization: doc.specialization,
      consultationNotesAllowed: doc.consultationNotesAllowed,
    }));
  }

  async getDoctorSchedule(doctorId) {
    const doctor = await Doctor.findById(doctorId).populate('user', 'name');
    if (!doctor) {
      throw ApiError.notFound('Doctor not found');
    }

    const schedule = await DoctorSchedule.findOne({ doctor: doctorId }).lean();
    if (!schedule) {
      throw ApiError.notFound('Schedule not found for this doctor');
    }

    return {
      doctorId: doctor._id,
      doctorName: doctor.user?.name,
      slotDurationMinutes: schedule.slotDurationMinutes,
      workingDays: schedule.workingDays,
    };
  }

  async updateDoctorSchedule(doctorId, { slotDurationMinutes, workingDays }, adminUser) {
    const doctor = await Doctor.findById(doctorId).populate('user', 'name');
    if (!doctor) {
      throw ApiError.notFound('Doctor not found');
    }

    let schedule = await DoctorSchedule.findOne({ doctor: doctorId });
    if (!schedule) {
      schedule = new DoctorSchedule({ doctor: doctorId });
    }

    if (slotDurationMinutes !== undefined) {
      schedule.slotDurationMinutes = slotDurationMinutes;
    }
    if (workingDays !== undefined) {
      schedule.workingDays = workingDays;
    }

    await schedule.save();

    auditService.log({
      user: adminUser._id,
      userEmail: adminUser.email,
      role: adminUser.role,
      action: AUDIT_ACTIONS.SCHEDULE_UPDATED,
      entity: 'DoctorSchedule',
      entityId: schedule._id,
      metadata: { doctorId, slotDurationMinutes },
    });

    return {
      doctorId: doctor._id,
      doctorName: doctor.user?.name,
      slotDurationMinutes: schedule.slotDurationMinutes,
      workingDays: schedule.workingDays,
    };
  }
}

export const doctorService = new DoctorService();
