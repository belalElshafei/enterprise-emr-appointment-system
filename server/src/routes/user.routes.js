import { Router } from 'express';
import { createDoctor, createReceptionist } from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { createDoctorSchema, createReceptionistSchema } from '../validators/user.validator.js';
import { ROLES } from '../config/constants.js';

const router = Router();

// Only Super Admin can register doctors and receptionists
router.use(authenticate, authorize(ROLES.SUPER_ADMIN));

router.post('/doctors', validate(createDoctorSchema), createDoctor);
router.post('/receptionists', validate(createReceptionistSchema), createReceptionist);

export default router;
