import { NextFunction, Request, Response } from 'express';
import { OrderStatus } from '../models/Order';
import * as orderService from '../services/order.service';
import { sendSuccess } from '../utils/response';

export async function listOrders(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await orderService.listOrders({
      requesterId: req.user!.id,
      requesterRole: req.user!.role,
      status: req.query.status as OrderStatus | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    sendSuccess(res, 200, { orders: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const order = await orderService.getOrderById({
      orderId: req.params.id as string,
      requesterId: req.user!.id,
      requesterRole: req.user!.role,
    });
    sendSuccess(res, 200, { order });
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const order = await orderService.updateOrderStatus({
      orderId: req.params.id as string,
      status: req.body.status,
    });
    sendSuccess(res, 200, { order });
  } catch (err) {
    next(err);
  }
}

export async function createOrder(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const order = await orderService.createCustomerOrder({
      customerId: req.user!.id,
      items: req.body.items,
    });
    sendSuccess(res, 201, { order });
  } catch (err) {
    next(err);
  }
}
