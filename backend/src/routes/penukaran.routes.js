import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as c from '../controllers/penukaran.controller.js';
import { createPenukaranSchema } from '../validators/penukaran.validator.js';

const router = Router();

router.use(auth);

// flow penukaran merch
router.post('/', authorize('WARGA'), validate(createPenukaranSchema), c.create);
router.get('/', c.list);
router.get('/:id', c.detail);
router.patch('/:id/proses', authorize('PEMBINA'), c.proses);
router.patch('/:id/selesai', authorize('PEMBINA'), c.selesai);
router.patch('/:id/tolak', authorize('PEMBINA'), c.tolak);

export default router;
