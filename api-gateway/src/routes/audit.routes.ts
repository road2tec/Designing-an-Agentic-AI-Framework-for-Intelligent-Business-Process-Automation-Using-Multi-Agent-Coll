import { Router } from 'express';
import * as auditController from '../controllers/audit.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { listAuditLogsQuerySchema } from '../validators/audit.validator';

const router = Router();

router.use(authenticate);
router.use(requireRoles('manager', 'owner'));

router.get(
  '/',
  validate({ query: listAuditLogsQuerySchema }),
  auditController.listAuditLogs,
);

export default router;
