import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as c from '../controllers/dashboard.controller.js';
import { dashboardPembinaQuerySchema } from '../validators/dashboard.validator.js';

const router = Router();

router.use(auth);

// route dashboard sesuai role
router.get('/warga', authorize('WARGA'), c.warga);
router.get(
    '/pembina',
    authorize('PEMBINA'),
    validate(dashboardPembinaQuerySchema, 'query'),
    c.pembina
);

export default router;
