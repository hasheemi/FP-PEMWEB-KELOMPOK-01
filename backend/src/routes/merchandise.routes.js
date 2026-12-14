import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { multipart } from '../middlewares/upload.js';
import { MAX_GAMBAR_BYTES } from '../config/env.js';
import * as c from '../controllers/merchandise.controller.js';
import {
    createMerchandiseSchema,
    updateMerchandiseSchema,
} from '../validators/merchandise.validator.js';

const router = Router();

router.use(auth);

// multipart opsional: kirim JSON biasa, atau multipart dengan field `gambar` (maks 5MB)
const gambarUpload = multipart({ fileField: 'gambar', maxBytes: MAX_GAMBAR_BYTES });

// crud merch buat pembina
router.get('/', c.list);
router.post(
    '/',
    authorize('PEMBINA'),
    gambarUpload,
    validate(createMerchandiseSchema),
    c.create,
);
router.put(
    '/:id',
    authorize('PEMBINA'),
    gambarUpload,
    validate(updateMerchandiseSchema),
    c.update,
);
router.delete('/:id', authorize('PEMBINA'), c.remove);

export default router;
