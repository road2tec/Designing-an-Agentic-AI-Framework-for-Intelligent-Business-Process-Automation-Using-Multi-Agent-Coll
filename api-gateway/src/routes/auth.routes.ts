import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  loginSchema,
  registerSchema,
  updateMeSchema,
} from '../validators/auth.validator';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  authController.register,
);

router.post(
  '/login',
  authRateLimiter,
  validate({ body: loginSchema }),
  authController.login,
);

router.get('/me', authenticate, authController.getMe);

router.patch(
  '/me',
  authenticate,
  validate({ body: updateMeSchema }),
  authController.updateMe,
);

export default router;
