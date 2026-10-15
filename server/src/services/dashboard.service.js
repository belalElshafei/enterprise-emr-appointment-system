import { Appointment } from '../models/appointment.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Patient } from '../models/patient.model.js';
import { nowClinic } from '../utils/timezone.js';
import { ROLES, APPOINTMENT_STATUS } from '../config/constants.js';

class DashboardService {
  async getStats(currentUser) {
    const today = nowClinic().format('YYYY-MM-DD');

    const baseFilter = {};

    // Role-scoping: Doctors only see stats for their own schedule
    if (currentUser.role === ROLES.DOCTOR && currentUser.doctorProfile) {
      baseFilter.doctor = currentUser.doctorProfile._id || currentUser.doctorProfile;
    }

    const todayFilter = { ...baseFilter, date: today };

    const [
      totalToday,
      scheduledToday,
      arrivedToday,
      completedToday,
      cancelledToday,
      totalDoctors,
      totalPatients,
      upcomingAppointments,
    ] = await Promise.all([
      Appointment.countDocuments(todayFilter),
      Appointment.countDocuments({ ...todayFilter, status: APPOINTMENT_STATUS.SCHEDULED }),
      Appointment.countDocuments({ ...todayFilter, status: APPOINTMENT_STATUS.ARRIVED }),
      Appointment.countDocuments({ ...todayFilter, status: APPOINTMENT_STATUS.COMPLETED }),
      Appointment.countDocuments({ ...todayFilter, status: APPOINTMENT_STATUS.CANCELLED }),
      Doctor.countDocuments(),
      Patient.countDocuments(),
      Appointment.find({ ...todayFilter, status: { $in: [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.ARRIVED] } })
        .sort({ slotStart: 1 })
        .limit(5)
        .populate('patient', 'patientId name mobile')
        .populate({
          path: 'doctor',
          populate: { path: 'user', select: 'name' },
        })
        .lean(),
    ]);

    return {
      today,
      metrics: {
        totalToday,
        scheduled: scheduledToday,
        arrived: arrivedToday,
        completed: completedToday,
        cancelled: cancelledToday,
        totalDoctors,
        totalPatients,
      },
      upcomingAppointments,
    };
  }
}

export const dashboardService = new DashboardService();
