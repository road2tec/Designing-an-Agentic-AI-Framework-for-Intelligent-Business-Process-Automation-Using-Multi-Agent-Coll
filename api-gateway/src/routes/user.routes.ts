import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import {
  createUserSchema,
  listUsersQuerySchema,
  updateUserSchema,
  userIdParamSchema,
} from '../validators/user.validator';

const router = Router();

router.use(authenticate);
router.use(requireRoles('owner'));

router.get(
  '/',
  validate({ query: listUsersQuerySchema }),
  userController.listUsers,
);

router.post(
  '/',
  validate({ body: createUserSchema }),
  userController.createUser,
);

router.patch(
  '/:id',
  validate({ params: userIdParamSchema, body: updateUserSchema }),
  userController.updateUser,
);

export default router;
