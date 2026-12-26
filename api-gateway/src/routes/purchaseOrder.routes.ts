import { Router } from 'express';
import * as procurementController from '../controllers/procurement.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import {
  listPurchaseOrdersQuerySchema,
  purchaseOrderIdParamSchema,
} from '../validators/procurement.validator';

const router = Router();

router.use(authenticate);
router.use(requireRoles('staff', 'manager', 'owner'));

router.get(
  '/',
  validate({ query: listPurchaseOrdersQuerySchema }),
  procurementController.listPurchaseOrders,
);

router.get(
  '/:id',
  validate({ params: purchaseOrderIdParamSchema }),
  procurementController.getPurchaseOrderById,
);

export default router;
