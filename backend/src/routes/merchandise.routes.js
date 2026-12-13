import { Router } from 'express';
import { auth, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import * as c from '../controllers/merchandise.controller.js';
import {
    createMerchandiseSchema,
    updateMerchandiseSchema,
} from '../validators/merchandise.validator.js';

const router = Router();

router.use(auth);

// crud merch buat pembina
router.get('/', c.list);
router.post('/', authorize('PEMBINA'), validate(createMerchandiseSchema), c.create);
router.put('/:id', authorize('PEMBINA'), validate(updateMerchandiseSchema), c.update);
router.delete('/:id', authorize('PEMBINA'), c.remove);

export default router;
