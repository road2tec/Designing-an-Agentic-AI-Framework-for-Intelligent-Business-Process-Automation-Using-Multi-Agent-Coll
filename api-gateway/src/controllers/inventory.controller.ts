import { NextFunction, Request, Response } from 'express';
import * as inventoryService from '../services/inventory.service';
import { sendSuccess } from '../utils/response';

export async function getInventory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await inventoryService.getInventory(
      req.query as unknown as Parameters<typeof inventoryService.getInventory>[0],
    );
    sendSuccess(res, 200, { inventory: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getLowStockInventory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await inventoryService.getLowStockInventory(
      req.query as unknown as Parameters<typeof inventoryService.getLowStockInventory>[0],
    );
    sendSuccess(res, 200, { inventory: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}
