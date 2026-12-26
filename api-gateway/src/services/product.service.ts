import { FilterQuery } from 'mongoose';
import { IProduct, Product } from '../models/Product';
import { AppError } from '../utils/errors';
import { paiseToRupees } from '../utils/money';

export interface SafeProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  pricePaise: number;
  priceRupees: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toSafeProduct(product: IProduct): SafeProduct {
  return {
    id: product._id.toString(),
    sku: product.sku,
    name: product.name,
    category: product.category,
    description: product.description,
    pricePaise: product.pricePaise,
    priceRupees: paiseToRupees(product.pricePaise),
    isActive: product.isActive,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export async function listProducts(query: {
  search?: string;
  category?: string;
  sortBy: 'name' | 'pricePaise' | 'createdAt';
  sortOrder: 'asc' | 'desc';
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IProduct> = { isActive: true };

  if (query.category) {
    filter.category = new RegExp(`^${escapeRegex(query.category)}$`, 'i');
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { description: regex }];
  }

  const sortDirection = query.sortOrder === 'desc' ? -1 : 1;
  const skip = (query.page - 1) * query.limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ [query.sortBy]: sortDirection })
      .skip(skip)
      .limit(query.limit),
    Product.countDocuments(filter),
  ]);

  return {
    items: products.map(toSafeProduct),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function getProductById(id: string): Promise<SafeProduct> {
  const product = await Product.findOne({ _id: id, isActive: true });
  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }
  return toSafeProduct(product);
}
