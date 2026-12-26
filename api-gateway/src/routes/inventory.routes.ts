import { Router } from 'express';
import * as inventoryController from '../controllers/inventory.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { listInventoryQuerySchema } from '../validators/inventory.validator';

const router = Router();

router.use(authenticate);
router.use(requireRoles('staff', 'manager', 'owner'));

router.get(
  '/',
  validate({ query: listInventoryQuerySchema }),
  inventoryController.getInventory,
);

router.get(
  '/low-stock',
  validate({ query: listInventoryQuerySchema }),
  inventoryController.getLowStockInventory,
);

export default router;
