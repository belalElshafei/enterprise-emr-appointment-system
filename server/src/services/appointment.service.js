import { Appointment } from '../models/appointment.model.js';
import { Doctor } from '../models/doctor.model.js';
import { DoctorSchedule } from '../models/doctorSchedule.model.js';
import { Patient } from '../models/patient.model.js';
import { Department } from '../models/department.model.js';
import { ApiError } from '../utils/ApiError.js';
import { generateSlots } from './slot.service.js';
import { isSlotInPast } from '../utils/timezone.js';
import { APPOINTMENT_STATUS, ROLES, AUDIT_ACTIONS } from '../config/constants.js';
import { auditService } from './audit.service.js';
import { emitAppointmentEvent } from '../sockets/socket.js';

// Status Transition State Machine
export const ALLOWED_TRANSITIONS = {
  [APPOINTMENT_STATUS.SCHEDULED]: [
    APPOINTMENT_STATUS.ARRIVED,
    APPOINTMENT_STATUS.CANCELLED,
  ],
  [APPOINTMENT_STATUS.ARRIVED]: [
    APPOINTMENT_STATUS.COMPLETED,
    APPOINTMENT_STATUS.CANCELLED,
  ],
  [APPOINTMENT_STATUS.COMPLETED]: [],
  [APPOINTMENT_STATUS.CANCELLED]: [],
};

export const validateStatusTransition = (currentStatus, newStatus) => {
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(newStatus)) {
    throw ApiError.conflict(
      `Invalid status transition: cannot change appointment from ${currentStatus} to ${newStatus}`
    );
  }
};

class AppointmentService {
  /**
   * Book an appointment with robust concurrency handling and double booking prevention.
   */
  async bookAppointment({
    existingPatientId,
    newPatient,
    doctorId,
    departmentId,
    date,
    slotStart,
    purpose = 'General Consultation',
    notes = '',
    currentUser,
    ip = null,
  }) {
    // 1. Verify doctor and department
    const doctor = await Doctor.findById(doctorId).populate('user', 'name');
    if (!doctor) {
      throw ApiError.notFound('Doctor not found');
    }

    const department = await Department.findById(departmentId || doctor.department);
    if (!department) {
      throw ApiError.notFound('Department not found');
    }

    // 2. Resolve patient (existing or create new)
    let patient;
    if (existingPatientId) {
      patient = await Patient.findById(existingPatientId);
      if (!patient) {
        throw ApiError.notFound('Existing patient not found with provided ID');
      }
    } else if (newPatient) {
      if (!newPatient.name || !newPatient.mobile) {
        throw ApiError.badRequest('New patient must have name and mobile number');
      }
      patient = await Patient.create(newPatient);
    } else {
      throw ApiError.badRequest('Either existingPatientId or newPatient details must be provided');
    }

    // 3. Verify slot validity against doctor's schedule
    const schedule = await DoctorSchedule.findOne({ doctor: doctorId });
    if (!schedule) {
      throw ApiError.badRequest('Doctor schedule is not configured');
    }

    const availableGeneratedSlots = generateSlots(schedule, date);
    const targetSlot = availableGeneratedSlots.find((s) => s.start === slotStart);

    if (!targetSlot) {
      throw ApiError.badRequest(
        `Slot ${slotStart} is not a valid schedule slot for doctor on date ${date}`
      );
    }

    // 4. Verify slot is not in the past
    if (isSlotInPast(date, slotStart)) {
      throw ApiError.badRequest('Cannot book an appointment for a past slot');
    }

    // 5. Attempt insertion. The partial unique compound index guarantees exactly 1 booking.
    try {
      const appointment = await Appointment.create({
        patient: patient._id,
        doctor: doctor._id,
        department: department._id,
        date,
        slotStart: targetSlot.start,
        slotEnd: targetSlot.end,
        purpose,
        notes,
        status: APPOINTMENT_STATUS.SCHEDULED,
        createdBy: currentUser?._id,
        patientName: patient.name,
        patientMobile: patient.mobile,
        doctorName: doctor.user?.name,
        departmentName: department.name,
      });

      // Audit log
      auditService.log({
        user: currentUser?._id,
        userEmail: currentUser?.email,
        role: currentUser?.role,
        action: AUDIT_ACTIONS.APPOINTMENT_CREATED,
        entity: 'Appointment',
        entityId: appointment._id,
        metadata: {
          doctor: doctor.user?.name,
          patient: patient.name,
          date,
          slot: `${targetSlot.start}-${targetSlot.end}`,
        },
        ip,
      });

      // Real-time broadcast
      emitAppointmentEvent('appointment:created', {
        ...appointment.toObject(),
        doctorUserId: doctor.user?._id,
      });

      return appointment;
    } catch (error) {
      // Catch MongoDB unique index collision error (code 11000)
      if (error.code === 11000) {
        throw ApiError.conflict('Slot already booked');
      }
      throw error;
    }
  }

  /**
   * List appointments with role-scoping, server-side pagination, sorting, and filtering.
   */
  async listAppointments(params, currentUser) {
    const {
      page = 1,
      limit = 10,
      sortBy = 'date',
      order = 'asc',
      status,
      doctorId,
      departmentId,
      startDate,
      endDate,
      search,
    } = params;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const filter = {};

    // Strict role scoping: Doctor can view ONLY own appointments
    if (currentUser.role === ROLES.DOCTOR) {
      if (!currentUser.doctorProfile) {
        throw ApiError.forbidden('Doctor profile is not associated with this account');
      }
      filter.doctor = currentUser.doctorProfile._id || currentUser.doctorProfile;
    } else if (doctorId) {
      filter.doctor = doctorId;
    }

    if (departmentId) {
      filter.department = departmentId;
    }

    if (status) {
      filter.status = status;
    }

    if (startDate && endDate) {
      filter.date = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      filter.date = { $gte: startDate };
    } else if (endDate) {
      filter.date = { $lte: endDate };
    }

    if (search && search.trim().length > 0) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { patientName: regex },
        { patientMobile: regex },
        { doctorName: regex },
        { purpose: regex },
      ];
    }

    const sortOrder = order.toLowerCase() === 'desc' ? -1 : 1;
    const allowedSortFields = ['date', 'slotStart', 'createdAt', 'status', 'patientName'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'date';

    const sortOptions = {};
    sortOptions[sortField] = sortOrder;
    if (sortField === 'date') {
      sortOptions.slotStart = sortOrder;
    }

    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum)
        .populate('patient', 'patientId name mobile gender dob')
        .populate({
          path: 'doctor',
          populate: { path: 'user', select: 'name email' },
        })
        .populate('department', 'name')
        .lean(),
      Appointment.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum) || 1;

    return {
      appointments,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages,
      },
    };
  }

  async getAppointmentById(id, currentUser) {
    const appointment = await Appointment.findById(id)
      .populate('patient', 'patientId name mobile gender dob email')
      .populate({
        path: 'doctor',
        populate: { path: 'user', select: 'name email' },
      })
      .populate('department', 'name')
      .lean();

    if (!appointment) {
      throw ApiError.notFound('Appointment not found');
    }

    // Role check: doctor can only view own appointment
    if (currentUser.role === ROLES.DOCTOR) {
      const userDoctorId = String(currentUser.doctorProfile?._id || currentUser.doctorProfile);
      const apptDoctorId = String(appointment.doctor?._id || appointment.doctor);
      if (userDoctorId !== apptDoctorId) {
        throw ApiError.forbidden('You are not authorized to view this appointment');
      }
    }

    return appointment;
  }

  /**
   * Update appointment purpose/notes or reschedule.
   */
  async updateAppointment(id, updateData, currentUser, ip = null) {
    const appointment = await Appointment.findById(id).populate({
      path: 'doctor',
      populate: { path: 'user', select: '_id' },
    });

    if (!appointment) {
      throw ApiError.notFound('Appointment not found');
    }

    if (currentUser.role === ROLES.DOCTOR) {
      const userDoctorId = String(currentUser.doctorProfile?._id || currentUser.doctorProfile);
      const apptDoctorId = String(appointment.doctor?._id);
      if (userDoctorId !== apptDoctorId) {
        throw ApiError.forbidden('You are not authorized to edit this appointment');
      }
    }

    const { purpose, notes, date, slotStart } = updateData;

    if (purpose !== undefined) appointment.purpose = purpose;
    if (notes !== undefined) appointment.notes = notes;

    // Reschedule handling
    if (date || slotStart) {
      const targetDate = date || appointment.date;
      const targetSlotStart = slotStart || appointment.slotStart;

      const schedule = await DoctorSchedule.findOne({ doctor: appointment.doctor._id });
      const availableGeneratedSlots = generateSlots(schedule, targetDate);
      const targetSlot = availableGeneratedSlots.find((s) => s.start === targetSlotStart);

      if (!targetSlot) {
        throw ApiError.badRequest(`Slot ${targetSlotStart} is not available on ${targetDate}`);
      }

      if (isSlotInPast(targetDate, targetSlotStart)) {
        throw ApiError.badRequest('Cannot reschedule to a past slot');
      }

      appointment.date = targetDate;
      appointment.slotStart = targetSlot.start;
      appointment.slotEnd = targetSlot.end;
    }

    try {
      await appointment.save();

      auditService.log({
        user: currentUser._id,
        userEmail: currentUser.email,
        role: currentUser.role,
        action: AUDIT_ACTIONS.APPOINTMENT_UPDATED,
        entity: 'Appointment',
        entityId: appointment._id,
        metadata: { updateData },
        ip,
      });

      emitAppointmentEvent('appointment:updated', {
        ...appointment.toObject(),
        doctorUserId: appointment.doctor?.user?._id,
      });

      return appointment;
    } catch (err) {
      if (err.code === 11000) {
        throw ApiError.conflict('Slot already booked');
      }
      throw err;
    }
  }

  /**
   * Soft-cancel appointment.
   */
  async cancelAppointment(id, reason, currentUser, ip = null) {
    const appointment = await Appointment.findById(id).populate({
      path: 'doctor',
      populate: { path: 'user', select: '_id' },
    });

    if (!appointment) {
      throw ApiError.notFound('Appointment not found');
    }

    // Role check: Doctor can cancel only own appointments
    if (currentUser.role === ROLES.DOCTOR) {
      const userDoctorId = String(currentUser.doctorProfile?._id || currentUser.doctorProfile);
      const apptDoctorId = String(appointment.doctor?._id);
      if (userDoctorId !== apptDoctorId) {
        throw ApiError.forbidden('You are not authorized to cancel this appointment');
      }
    }

    validateStatusTransition(appointment.status, APPOINTMENT_STATUS.CANCELLED);

    appointment.status = APPOINTMENT_STATUS.CANCELLED;
    appointment.cancelledReason = reason || 'Cancelled by staff';
    await appointment.save();

    auditService.log({
      user: currentUser._id,
      userEmail: currentUser.email,
      role: currentUser.role,
      action: AUDIT_ACTIONS.APPOINTMENT_CANCELLED,
      entity: 'Appointment',
      entityId: appointment._id,
      metadata: { reason },
      ip,
    });

    emitAppointmentEvent('appointment:cancelled', {
      ...appointment.toObject(),
      doctorUserId: appointment.doctor?.user?._id,
    });

    return appointment;
  }

  /**
   * Mark appointment as ARRIVED.
   */
  async markArrived(id, currentUser, ip = null) {
    const appointment = await Appointment.findById(id).populate({
      path: 'doctor',
      populate: { path: 'user', select: '_id' },
    });

    if (!appointment) {
      throw ApiError.notFound('Appointment not found');
    }

    validateStatusTransition(appointment.status, APPOINTMENT_STATUS.ARRIVED);

    appointment.status = APPOINTMENT_STATUS.ARRIVED;
    await appointment.save();

    auditService.log({
      user: currentUser._id,
      userEmail: currentUser.email,
      role: currentUser.role,
      action: AUDIT_ACTIONS.APPOINTMENT_ARRIVED,
      entity: 'Appointment',
      entityId: appointment._id,
      metadata: {},
      ip,
    });

    emitAppointmentEvent('appointment:updated', {
      ...appointment.toObject(),
      doctorUserId: appointment.doctor?.user?._id,
    });

    return appointment;
  }

  /**
   * Mark appointment as COMPLETED.
   */
  async markCompleted(id, notes, currentUser, ip = null) {
    const appointment = await Appointment.findById(id).populate({
      path: 'doctor',
      populate: { path: 'user', select: '_id' },
    });

    if (!appointment) {
      throw ApiError.notFound('Appointment not found');
    }

    if (currentUser.role === ROLES.DOCTOR) {
      const userDoctorId = String(currentUser.doctorProfile?._id || currentUser.doctorProfile);
      const apptDoctorId = String(appointment.doctor?._id);
      if (userDoctorId !== apptDoctorId) {
        throw ApiError.forbidden('You are not authorized to complete this appointment');
      }
    }

    validateStatusTransition(appointment.status, APPOINTMENT_STATUS.COMPLETED);

    appointment.status = APPOINTMENT_STATUS.COMPLETED;
    if (notes !== undefined) {
      appointment.notes = notes;
    }
    await appointment.save();

    auditService.log({
      user: currentUser._id,
      userEmail: currentUser.email,
      role: currentUser.role,
      action: AUDIT_ACTIONS.APPOINTMENT_COMPLETED,
      entity: 'Appointment',
      entityId: appointment._id,
      metadata: {},
      ip,
    });

    emitAppointmentEvent('appointment:updated', {
      ...appointment.toObject(),
      doctorUserId: appointment.doctor?.user?._id,
    });

    return appointment;
  }
}

export const appointmentService = new AppointmentService();
