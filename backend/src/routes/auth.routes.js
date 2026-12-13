import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import * as c from '../controllers/auth.controller.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';
import { auth } from '../middlewares/auth.js';

const router = Router();

// route authentikasi dan detail
router.post('/register', validate(registerSchema), c.register);
router.post('/login', validate(loginSchema), c.login);
router.get('/me', auth, c.me);

export default router;
