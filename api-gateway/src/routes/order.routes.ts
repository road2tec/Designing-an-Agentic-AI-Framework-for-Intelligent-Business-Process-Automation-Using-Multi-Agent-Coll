import { Router } from 'express';
import * as orderController from '../controllers/order.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from '../validators/order.validator';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireRoles('customer'),
  validate({ body: createOrderSchema }),
  orderController.createOrder,
);

router.get(
  '/',
  validate({ query: listOrdersQuerySchema }),
  orderController.listOrders,
);

router.post(
  '/',
  requireRoles('customer'),
  validate({ body: createOrderSchema }),
  orderController.createOrder,
);

router.get(
  '/:id',
  validate({ params: orderIdParamSchema }),
  orderController.getOrderById,
);

router.patch(
  '/:id/status',
  requireRoles('staff', 'manager', 'owner'),
  validate({ params: orderIdParamSchema, body: updateOrderStatusSchema }),
  orderController.updateOrderStatus,
);

export default router;
