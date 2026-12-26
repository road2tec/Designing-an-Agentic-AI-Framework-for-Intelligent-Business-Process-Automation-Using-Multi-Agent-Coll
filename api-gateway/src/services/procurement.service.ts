import { FilterQuery } from 'mongoose';
import { IPurchaseOrder, PurchaseOrder, PurchaseOrderStatus } from '../models/PurchaseOrder';
import { Supplier } from '../models/Supplier';
import { AppError } from '../utils/errors';
import { paiseToRupees } from '../utils/money';

export async function listPurchaseOrders(query: {
  status?: PurchaseOrderStatus;
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IPurchaseOrder> = {};
  if (query.status) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [orders, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .populate('supplierId', 'name contact rating leadTimeDays')
      .populate('items.productId', 'sku name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    PurchaseOrder.countDocuments(filter),
  ]);

  const items = orders.map((po) => ({
    id: po._id.toString(),
    supplier: po.supplierId,
    items: po.items,
    totalPaise: po.totalPaise,
    totalRupees: paiseToRupees(po.totalPaise),
    status: po.status,
    createdBy: po.createdBy,
    createdAt: po.createdAt,
    updatedAt: po.updatedAt,
  }));

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function getPurchaseOrderById(id: string) {
  const po = await PurchaseOrder.findById(id)
    .populate('supplierId', 'name contact rating leadTimeDays')
    .populate('items.productId', 'sku name');

  if (!po) {
    throw new AppError(404, 'NOT_FOUND', 'Purchase order not found');
  }

  return {
    id: po._id.toString(),
    supplier: po.supplierId,
    items: po.items,
    totalPaise: po.totalPaise,
    totalRupees: paiseToRupees(po.totalPaise),
    status: po.status,
    createdBy: po.createdBy,
    createdAt: po.createdAt,
    updatedAt: po.updatedAt,
  };
}

export async function listSuppliers(query: { page: number; limit: number }) {
  const skip = (query.page - 1) * query.limit;
  const [suppliers, total] = await Promise.all([
    Supplier.find({ isActive: true }).sort({ rating: -1 }).skip(skip).limit(query.limit),
    Supplier.countDocuments({ isActive: true }),
  ]);

  return {
    items: suppliers,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}
