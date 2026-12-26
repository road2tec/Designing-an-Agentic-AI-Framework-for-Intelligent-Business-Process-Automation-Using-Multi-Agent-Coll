import { NextFunction, Request, Response } from 'express';
import { PurchaseOrderStatus } from '../models/PurchaseOrder';
import * as procurementService from '../services/procurement.service';
import { sendSuccess } from '../utils/response';

export async function listPurchaseOrders(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await procurementService.listPurchaseOrders({
      status: req.query.status as PurchaseOrderStatus | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    sendSuccess(res, 200, { purchaseOrders: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getPurchaseOrderById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const purchaseOrder = await procurementService.getPurchaseOrderById(
      req.params.id as string,
    );
    sendSuccess(res, 200, { purchaseOrder });
  } catch (err) {
    next(err);
  }
}

export async function listSuppliers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await procurementService.listSuppliers({
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    sendSuccess(res, 200, { suppliers: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}
