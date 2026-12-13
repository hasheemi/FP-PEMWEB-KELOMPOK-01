import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as c from '../controllers/kategori.controller.js';
import { createKategoriSchema, updateKategoriSchema } from '../validators/kategori.validator.js';

const router = Router();

router.use(auth);

// route terkait kategori yang diterima bank sampah
router.get('/', c.list);
router.post('/', authorize('PEMBINA'), validate(createKategoriSchema), c.create);
router.put('/:id', authorize('PEMBINA'), validate(updateKategoriSchema), c.update);
router.delete('/:id', authorize('PEMBINA'), c.remove);

export default router;
