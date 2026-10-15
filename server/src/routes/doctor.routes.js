import { Router } from 'express';
import {
  getDoctors,
  getDoctorSchedule,
  updateDoctorSchedule,
} from '../controllers/doctor.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { updateScheduleSchema } from '../validators/doctor.validator.js';
import { ROLES } from '../config/constants.js';

const router = Router();

// Any authenticated user can view doctor list and schedule
router.get('/', authenticate, getDoctors);
router.get('/:id/schedule', authenticate, getDoctorSchedule);

// Only Super Admin can modify schedules
router.put(
  '/:id/schedule',
  authenticate,
  authorize(ROLES.SUPER_ADMIN),
  validate(updateScheduleSchema),
  updateDoctorSchedule
);

export default router;
