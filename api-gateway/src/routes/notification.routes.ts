import { NextFunction, Request, Response, Router } from 'express';
import { Types } from 'mongoose';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { Notification } from '../models/Notification';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { productIdParamSchema } from '../validators/product.validator';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = new Types.ObjectId(req.user!.id);
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId }).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ userId, isRead: false }),
    ]);
    sendSuccess(res, 200, { notifications }, { unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/read',
  validate({ params: productIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const notification = await Notification.findOneAndUpdate(
        {
          _id: new Types.ObjectId(req.params.id as string),
          userId: new Types.ObjectId(req.user!.id),
        },
        { $set: { isRead: true } },
        { new: true },
      );
      if (!notification) {
        throw new AppError(404, 'NOT_FOUND', 'Notification not found');
      }
      sendSuccess(res, 200, { notification });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
