import { Router } from 'express';
import * as taskController from '../controllers/task.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskEventsQuerySchema,
  taskIdParamSchema,
} from '../validators/task.validator';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireRoles('staff', 'manager', 'customer'),
  validate({ body: createTaskSchema }),
  taskController.createTask,
);

router.get(
  '/',
  requireRoles('staff', 'manager', 'owner', 'customer'),
  validate({ query: listTasksQuerySchema }),
  taskController.listTasks,
);

router.get(
  '/:id',
  requireRoles('staff', 'manager', 'owner', 'customer'),
  validate({ params: taskIdParamSchema }),
  taskController.getTaskById,
);

router.get(
  '/:id/events',
  requireRoles('staff', 'manager', 'owner', 'customer'),
  validate({ params: taskIdParamSchema, query: taskEventsQuerySchema }),
  taskController.getTaskEvents,
);

export default router;
