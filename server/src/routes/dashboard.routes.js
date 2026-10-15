import { Router } from 'express';
import { getStats } from '../controllers/dashboard.controller.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

router.get('/stats', authenticate, getStats);

export default router;
