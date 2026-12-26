import { Router } from 'express';
import * as procurementController from '../controllers/procurement.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { listSuppliersQuerySchema } from '../validators/procurement.validator';

const router = Router();

router.use(authenticate);
router.use(requireRoles('staff', 'manager', 'owner'));

router.get(
  '/',
  validate({ query: listSuppliersQuerySchema }),
  procurementController.listSuppliers,
);

export default router;
