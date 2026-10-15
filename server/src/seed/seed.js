import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { Doctor } from '../models/doctor.model.js';
import { DoctorSchedule } from '../models/doctorSchedule.model.js';
import { Patient } from '../models/patient.model.js';
import { Appointment } from '../models/appointment.model.js';
import { Counter } from '../models/counter.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { ROLES, DAYS_OF_WEEK } from '../config/constants.js';
import { logger } from '../utils/logger.js';

const seedDatabase = async () => {
  try {
    logger.info('Starting database seed...');
    await connectDB();

    // 1. Clear existing collections
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Doctor.deleteMany({}),
      DoctorSchedule.deleteMany({}),
      Patient.deleteMany({}),
      Appointment.deleteMany({}),
      Counter.deleteMany({}),
      RefreshToken.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
    logger.info('Cleaned old database records.');

    // Pre-hash password for consistent demo credentials
    const defaultPasswordHash = await bcrypt.hash('Password123!', 12);

    // 2. Create Super Admin
    const superAdmin = await User.create({
      name: 'Dr. Sarah Connor (Super Admin)',
      email: 'admin@clinic.com',
      passwordHash: defaultPasswordHash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });

    // 3. Create 2 Receptionists
    const receptionist1 = await User.create({
      name: 'Emma Watson',
      email: 'reception1@clinic.com',
      passwordHash: defaultPasswordHash,
      role: ROLES.RECEPTIONIST,
      isActive: true,
    });

    const receptionist2 = await User.create({
      name: 'James Miller',
      email: 'reception2@clinic.com',
      passwordHash: defaultPasswordHash,
      role: ROLES.RECEPTIONIST,
      isActive: true,
    });

    // 4. Create 3 Departments
    const deptCardiology = await Department.create({
      name: 'Cardiology',
      description: 'Heart and cardiovascular system care',
    });
    const deptNeurology = await Department.create({
      name: 'Neurology',
      description: 'Brain and nervous system disorders',
    });
    const deptGeneralMed = await Department.create({
      name: 'General Medicine',
      description: 'Primary adult healthcare and diagnosis',
    });

    // 5. Create 5 Doctors with specific profiles
    const doctorSeedData = [
      {
        name: 'Dr. Gregory House',
        email: 'dr.house@clinic.com',
        department: deptGeneralMed._id,
        specialization: 'Diagnostic Medicine & Nephrology',
      },
      {
        name: 'Dr. Cristina Yang',
        email: 'dr.yang@clinic.com',
        department: deptCardiology._id,
        specialization: 'Cardiothoracic Surgery',
      },
      {
        name: 'Dr. Derek Shepherd',
        email: 'dr.shepherd@clinic.com',
        department: deptNeurology._id,
        specialization: 'Neurosurgery',
      },
      {
        name: 'Dr. Lisa Cuddy',
        email: 'dr.cuddy@clinic.com',
        department: deptGeneralMed._id,
        specialization: 'Endocrinology & Internal Medicine',
      },
      {
        name: 'Dr. Preston Burke',
        email: 'dr.burke@clinic.com',
        department: deptCardiology._id,
        specialization: 'Cardiovascular Intervention',
      },
    ];

    // Standard working schedule requested in specification:
    // Morning 09:00-12:00, Lunch break 12:00-13:00, Evening 13:00-17:00
    const standardWeeklySchedule = DAYS_OF_WEEK.map((day) => {
      const isWeekday = !['saturday', 'sunday'].includes(day);
      return {
        day,
        isActive: isWeekday,
        sessions: isWeekday
          ? [
              { name: 'Morning Session', start: '09:00', end: '12:00' },
              { name: 'Evening Session', start: '13:00', end: '17:00' },
            ]
          : [],
        breaks: isWeekday
          ? [{ name: 'Lunch Break', start: '12:00', end: '13:00' }]
          : [],
      };
    });

    const doctors = [];

    for (const docData of doctorSeedData) {
      const user = await User.create({
        name: docData.name,
        email: docData.email,
        passwordHash: defaultPasswordHash,
        role: ROLES.DOCTOR,
        isActive: true,
      });

      const doctor = await Doctor.create({
        user: user._id,
        department: docData.department,
        specialization: docData.specialization,
        consultationNotesAllowed: true,
      });

      user.doctorProfile = doctor._id;
      await user.save();

      await DoctorSchedule.create({
        doctor: doctor._id,
        slotDurationMinutes: 30,
        workingDays: standardWeeklySchedule,
      });

      doctors.push({ ...doctor.toObject(), user });
    }

    // 6. Create 20 Patients
    const patientNames = [
      'Arthur Dent',
      'Ford Prefect',
      'Tricia McMillan',
      'Zaphod Beeblebrox',
      'Slartibartfast',
      'Marvin Paranoid',
      'Dirk Gently',
      'Richard MacDuff',
      'Reg Chronic',
      'Susan Way',
      'John Watson',
      'Sherlock Holmes',
      'Mycroft Holmes',
      'Irene Adler',
      'Molly Hooper',
      'Martha Hudson',
      'Greg Lestrade',
      'Jim Moriarty',
      'Mary Morstan',
      'Charles Milverton',
    ];

    const patients = [];
    for (let i = 0; i < patientNames.length; i++) {
      const p = await Patient.create({
        name: patientNames[i],
        mobile: `9876543${String(100 + i).padStart(3, '0')}`,
        gender: i % 2 === 0 ? 'MALE' : 'FEMALE',
        dob: `198${(i % 9) + 1}-0${(i % 8) + 1}-15`,
        email: `${patientNames[i].toLowerCase().replace(/\s+/g, '.')}@example.com`,
        bloodGroup: ['A+', 'B+', 'O+', 'AB+', 'O-'][i % 5],
        address: `${100 + i} Baker St, Suite ${i + 1}`,
      });
      patients.push(p);
    }

    logger.info('Database seeded successfully!');
    logger.info('==========================================');
    logger.info('DEMO ACCOUNTS (Password: Password123!)');
    logger.info(`Super Admin : admin@clinic.com`);
    logger.info(`Receptionist: reception1@clinic.com / reception2@clinic.com`);
    logger.info(`Doctors     : dr.house@clinic.com, dr.yang@clinic.com, etc.`);
    logger.info('==========================================');

    await disconnectDB();
    process.exit(0);
  } catch (err) {
    logger.error(`Seed failure: ${err.message}`, { stack: err.stack });
    process.exit(1);
  }
};

seedDatabase();
