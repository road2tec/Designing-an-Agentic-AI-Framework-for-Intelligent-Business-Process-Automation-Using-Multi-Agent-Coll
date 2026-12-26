import { Router } from 'express';
import * as productController from '../controllers/product.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  listProductsQuerySchema,
  productIdParamSchema,
} from '../validators/product.validator';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  validate({ query: listProductsQuerySchema }),
  productController.listProducts,
);

router.get(
  '/:id',
  validate({ params: productIdParamSchema }),
  productController.getProductById,
);

export default router;
