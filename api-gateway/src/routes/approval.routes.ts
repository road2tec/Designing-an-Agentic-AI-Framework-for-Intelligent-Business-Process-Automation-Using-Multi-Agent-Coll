import { Router } from 'express';
import * as approvalController from '../controllers/approval.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import {
  approvalIdParamSchema,
  listApprovalsQuerySchema,
  rejectApprovalSchema,
} from '../validators/approval.validator';

const router = Router();

router.use(authenticate);
router.use(requireRoles('manager'));

router.get(
  '/',
  validate({ query: listApprovalsQuerySchema }),
  approvalController.listApprovals,
);

router.get(
  '/:id',
  validate({ params: approvalIdParamSchema }),
  approvalController.getApprovalById,
);

router.post(
  '/:id/approve',
  validate({ params: approvalIdParamSchema }),
  approvalController.approveApproval,
);

router.post(
  '/:id/reject',
  validate({ params: approvalIdParamSchema, body: rejectApprovalSchema }),
  approvalController.rejectApproval,
);

export default router;
