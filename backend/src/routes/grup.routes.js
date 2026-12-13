import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as c from '../controllers/grup.controller.js';
import {
    createGrupSchema,
    grupAnggotaQuerySchema,
    joinGrupSchema,
} from '../validators/grup.validator.js';

const router = Router();

router.use(auth);

// route untuk grup , join dan list , tergantung role
router.post('/', authorize('PEMBINA'), validate(createGrupSchema), c.create);
router.get('/', c.list);
router.post('/join', authorize('WARGA'), validate(joinGrupSchema), c.join);
router.get('/:id', c.detail);
router.get(
    '/:id/anggota',
    authorize('PEMBINA'),
    validate(grupAnggotaQuerySchema, 'query'),
    c.anggota
);

export default router;
