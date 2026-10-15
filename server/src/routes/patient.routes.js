import { Router } from 'express';
import {
  searchPatients,
  getPatientById,
  createPatient,
} from '../controllers/patient.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { createPatientSchema, searchPatientSchema } from '../validators/patient.validator.js';
import { ROLES } from '../config/constants.js';

const router = Router();

router.use(authenticate);

// Super admin and receptionist can create patients and search patients
router.get('/search', validate(searchPatientSchema), searchPatients);
router.get('/:id', getPatientById);
router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.RECEPTIONIST),
  validate(createPatientSchema),
  createPatient
);

export default router;
