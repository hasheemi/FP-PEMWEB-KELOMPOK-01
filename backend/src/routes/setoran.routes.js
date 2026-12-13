import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { upload } from '../middlewares/upload.js';
import * as c from '../controllers/setoran.controller.js';
import { createSetoranSchema, tolakSetoranSchema } from '../validators/setoran.validator.js';

const router = Router();

router.use(auth);

// flow penyetoran sampah
router.post(
    '/',
    authorize('WARGA'),
    upload.single('foto'),
    validate(createSetoranSchema),
    c.create
);
router.get('/', c.list);
router.get('/:id', c.detail);
router.patch('/:id/acc', authorize('PEMBINA'), c.acc);
router.patch('/:id/tolak', authorize('PEMBINA'), validate(tolakSetoranSchema), c.tolak);
router.patch('/:id/selesai', authorize('PEMBINA'), c.selesai);
router.patch('/:id/batal', authorize('WARGA'), c.batal);

export default router;
