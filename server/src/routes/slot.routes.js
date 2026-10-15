import { Router } from 'express';
import { getSlots } from '../controllers/slot.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { getSlotsSchema } from '../validators/slot.validator.js';

const router = Router();

router.get('/', authenticate, validate(getSlotsSchema), getSlots);

export default router;
