import { Router } from 'express';
import {
  bookAppointment,
  listAppointments,
  getAppointmentById,
  updateAppointment,
  cancelAppointment,
  markArrived,
  markCompleted,
} from '../controllers/appointment.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  bookAppointmentSchema,
  listAppointmentsSchema,
  updateAppointmentSchema,
  cancelAppointmentSchema,
  completeAppointmentSchema,
} from '../validators/appointment.validator.js';
import { ROLES } from '../config/constants.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.RECEPTIONIST),
  validate(bookAppointmentSchema),
  bookAppointment
);

router.get('/', validate(listAppointmentsSchema), listAppointments);
router.get('/:id', getAppointmentById);

router.put('/:id', validate(updateAppointmentSchema), updateAppointment);

router.delete(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR),
  validate(cancelAppointmentSchema),
  cancelAppointment
);

router.post(
  '/:id/arrive',
  authorize(ROLES.SUPER_ADMIN, ROLES.RECEPTIONIST),
  markArrived
);

router.post(
  '/:id/complete',
  authorize(ROLES.SUPER_ADMIN, ROLES.DOCTOR),
  validate(completeAppointmentSchema),
  markCompleted
);

export default router;
