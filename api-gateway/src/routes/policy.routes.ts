import { NextFunction, Request, Response, Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { AuditLog } from '../models/AuditLog';
import { Policy } from '../models/Policy';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';

const router = Router();
router.use(authenticate);
router.use(requireRoles('manager', 'owner'));

const updatePolicySchema = z
  .object({
    value: z.union([z.number().int().min(0), z.boolean()]),
  })
  .strict();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const policies = await Policy.find({}).sort({ key: 1 });
    sendSuccess(res, 200, { policies });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:key',
  validate({ body: updatePolicySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = req.params.key as string;
      const policy = await Policy.findOne({ key });
      if (!policy) {
        throw new AppError(404, 'NOT_FOUND', `Policy '${key}' not found`);
      }

      const oldValue = policy.value;
      policy.value = req.body.value;
      policy.updatedBy = new Types.ObjectId(req.user!.id);
      await policy.save();

      await AuditLog.create({
        actorId: new Types.ObjectId(req.user!.id),
        agent: 'governance',
        action: 'policy_updated',
        input: { key, oldValue },
        output: { key, newValue: policy.value },
        timestamp: new Date(),
      });

      sendSuccess(res, 200, { policy });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
