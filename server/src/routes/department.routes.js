import { Router } from 'express';
import { getAllDepartments } from '../controllers/department.controller.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, getAllDepartments);

export default router;
