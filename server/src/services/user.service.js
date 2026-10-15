import { User } from '../models/user.model.js';
import { Doctor } from '../models/doctor.model.js';
import { DoctorSchedule } from '../models/doctorSchedule.model.js';
import { Department } from '../models/department.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES, AUDIT_ACTIONS, DAYS_OF_WEEK } from '../config/constants.js';
import { auditService } from './audit.service.js';

class UserService {
  async createDoctor({ name, email, password, departmentId, specialization, consultationNotesAllowed = true, adminUser }) {
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      throw ApiError.conflict(`User with email "${email}" already exists`);
    }

    const department = await Department.findById(departmentId);
    if (!department) {
      throw ApiError.notFound(`Department not found with ID: ${departmentId}`);
    }

    const passwordHash = await User.hashPassword(password);

    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      role: ROLES.DOCTOR,
    });

    const doctor = await Doctor.create({
      user: user._id,
      department: department._id,
      specialization,
      consultationNotesAllowed,
    });

    user.doctorProfile = doctor._id;
    await user.save();

    // Initialize a default standard schedule: Mon-Fri 09:00-12:00, 12:00-13:00 lunch break, 13:00-17:00
    const defaultWorkingDays = DAYS_OF_WEEK.map((day) => {
      const isWeekday = !['saturday', 'sunday'].includes(day);
      return {
        day,
        isActive: isWeekday,
        sessions: isWeekday
          ? [
              { name: 'Morning', start: '09:00', end: '12:00' },
              { name: 'Evening', start: '13:00', end: '17:00' },
            ]
          : [],
        breaks: isWeekday
          ? [{ name: 'Lunch Break', start: '12:00', end: '13:00' }]
          : [],
      };
    });

    await DoctorSchedule.create({
      doctor: doctor._id,
      slotDurationMinutes: 30,
      workingDays: defaultWorkingDays,
    });

    auditService.log({
      user: adminUser._id,
      userEmail: adminUser.email,
      role: adminUser.role,
      action: AUDIT_ACTIONS.USER_CREATED,
      entity: 'Doctor',
      entityId: doctor._id,
      metadata: { doctorUserId: user._id, email: user.email, department: department.name },
    });

    return {
      id: doctor._id,
      userId: user._id,
      name: user.name,
      email: user.email,
      department: {
        id: department._id,
        name: department.name,
      },
      specialization: doctor.specialization,
      consultationNotesAllowed: doctor.consultationNotesAllowed,
    };
  }

  async createReceptionist({ name, email, password, adminUser }) {
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      throw ApiError.conflict(`User with email "${email}" already exists`);
    }

    const passwordHash = await User.hashPassword(password);

    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      role: ROLES.RECEPTIONIST,
    });

    auditService.log({
      user: adminUser._id,
      userEmail: adminUser.email,
      role: adminUser.role,
      action: AUDIT_ACTIONS.USER_CREATED,
      entity: 'User',
      entityId: user._id,
      metadata: { role: ROLES.RECEPTIONIST, email: user.email },
    });

    return {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}

export const userService = new UserService();
