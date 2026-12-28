import { NextFunction, Request, Response, Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { Order } from '../models/Order';
import { Return } from '../models/Return';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { objectIdSchema } from '../validators/product.validator';

const router = Router();
router.use(authenticate);

const createReturnSchema = z
  .object({
    orderId: objectIdSchema,
    reason: z.string().trim().min(4).max(300),
  })
  .strict();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter =
      req.user!.role === 'customer'
        ? { customerId: new Types.ObjectId(req.user!.id) }
        : {};
    const returns = await Return.find(filter).sort({ createdAt: -1 }).limit(50);
    sendSuccess(res, 200, { returns });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  validate({ body: createReturnSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await Order.findById(req.body.orderId);
      if (!order) {
        throw new AppError(404, 'NOT_FOUND', 'Order not found');
      }
      if (
        req.user!.role === 'customer' &&
        order.customerId.toString() !== req.user!.id
      ) {
        throw new AppError(403, 'FORBIDDEN', 'You can only return your own orders');
      }
      if (order.status !== 'delivered') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Only delivered orders can be returned');
      }

      const ret = await Return.create({
        orderId: order._id,
        customerId: order.customerId,
        reason: req.body.reason,
        refundPaise: order.totalPaise,
        status: 'requested',
      });
      sendSuccess(res, 201, { return: ret });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
