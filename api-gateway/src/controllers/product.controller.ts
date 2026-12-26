import { NextFunction, Request, Response } from 'express';
import * as productService from '../services/product.service';
import { sendSuccess } from '../utils/response';

export async function listProducts(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await productService.listProducts(
      req.query as unknown as Parameters<typeof productService.listProducts>[0],
    );
    sendSuccess(res, 200, { products: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getProductById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const product = await productService.getProductById(id);
    sendSuccess(res, 200, { product });
  } catch (err) {
    next(err);
  }
}
