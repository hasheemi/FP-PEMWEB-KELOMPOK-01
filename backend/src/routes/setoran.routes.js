import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { multipart } from '../middlewares/upload.js';
import { MAX_FOTO_BYTES } from '../config/env.js';
import * as c from '../controllers/setoran.controller.js';
import { createSetoranSchema, tolakSetoranSchema } from '../validators/setoran.validator.js';

const router = Router();

router.use(auth);

// foto bukti setoran -> multipart field `foto`, maks 2MB
const fotoUpload = multipart({ fileField: 'foto', maxBytes: MAX_FOTO_BYTES });

router.post(
    '/',
    authorize('WARGA'),
    fotoUpload,
    validate(createSetoranSchema),
    c.create,
);
router.get('/', c.list);
router.get('/:id', c.detail);
router.patch('/:id/acc', authorize('PEMBINA'), c.acc);
router.patch('/:id/tolak', authorize('PEMBINA'), validate(tolakSetoranSchema), c.tolak);
router.patch('/:id/selesai', authorize('PEMBINA'), c.selesai);
router.patch('/:id/batal', authorize('WARGA'), c.batal);

export default router;
