import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';
import { Expense } from '../models/Expense';
import { SalesDaily } from '../models/SalesDaily';
import { paiseToRupees } from '../utils/money';
import { sendSuccess } from '../utils/response';

const router = Router();
router.use(authenticate);
router.use(requireRoles('manager', 'owner'));

router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const since = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

    const [dailySales, expensesAgg, categoryAgg] = await Promise.all([
      SalesDaily.aggregate<{ _id: Date; revenuePaise: number; unitsSold: number }>([
        { $match: { date: { $gte: since } } },
        {
          $group: {
            _id: '$date',
            revenuePaise: { $sum: '$revenuePaise' },
            unitsSold: { $sum: '$unitsSold' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Expense.aggregate<{ _id: string; amountPaise: number }>([
        { $match: { date: { $gte: since } } },
        { $group: { _id: '$category', amountPaise: { $sum: '$amountPaise' } } },
        { $sort: { amountPaise: -1 } },
      ]),
      SalesDaily.aggregate<{ _id: string; revenuePaise: number }>([
        { $match: { date: { $gte: since } } },
        {
          $lookup: {
            from: 'products',
            localField: 'productId',
            foreignField: '_id',
            as: 'product',
          },
        },
        { $unwind: '$product' },
        { $group: { _id: '$product.category', revenuePaise: { $sum: '$revenuePaise' } } },
        { $sort: { revenuePaise: -1 } },
      ]),
    ]);

    const totalRevenuePaise = dailySales.reduce((sum, d) => sum + d.revenuePaise, 0);
    const totalExpensesPaise = expensesAgg.reduce((sum, e) => sum + e.amountPaise, 0);

    let zScore = 0;
    let isAnomaly = false;
    if (dailySales.length >= 2) {
      const latest = dailySales[dailySales.length - 1]!.revenuePaise;
      const prev = dailySales.slice(0, -1).slice(-30).map((d) => d.revenuePaise);
      const mean = prev.reduce((s, v) => s + v, 0) / prev.length;
      const variance = prev.reduce((s, v) => s + (v - mean) ** 2, 0) / prev.length;
      const std = Math.sqrt(variance);
      if (std > 0) {
        zScore = Number(((latest - mean) / std).toFixed(2));
        isAnomaly = Math.abs(zScore) > 2.5;
      }
    }

    sendSuccess(res, 200, {
      overview: {
        totalRevenuePaise,
        totalRevenueRupees: paiseToRupees(totalRevenuePaise),
        totalExpensesPaise,
        totalExpensesRupees: paiseToRupees(totalExpensesPaise),
        netMarginPaise: totalRevenuePaise - totalExpensesPaise,
        netMarginRupees: paiseToRupees(totalRevenuePaise - totalExpensesPaise),
        anomaly: { zScore, isAnomaly },
        topCategories: categoryAgg.map((c) => ({
          category: c._id,
          revenuePaise: c.revenuePaise,
          revenueRupees: paiseToRupees(c.revenuePaise),
        })),
        expensesByCategory: expensesAgg.map((e) => ({
          category: e._id,
          amountPaise: e.amountPaise,
          amountRupees: paiseToRupees(e.amountPaise),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
