import { PipelineStage, Types } from 'mongoose';
import { Product } from '../models/Product';
import { paiseToRupees } from '../utils/money';

export interface StockByLocationItem {
  locationId: string;
  locationName: string;
  locationType: string;
  quantity: number;
}

export interface InventoryItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  pricePaise: number;
  priceRupees: number;
  reorderPoint: number;
  safetyStock: number;
  totalStock: number;
  lowStock: boolean;
  stockByLocation: StockByLocationItem[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function queryInventory(options: {
  search?: string;
  category?: string;
  locationId?: string;
  onlyLowStock: boolean;
  page: number;
  limit: number;
}) {
  const productMatch: Record<string, unknown> = { isActive: true };
  if (options.category) {
    productMatch.category = new RegExp(`^${escapeRegex(options.category)}$`, 'i');
  }
  if (options.search) {
    const regex = new RegExp(escapeRegex(options.search), 'i');
    productMatch.$or = [{ name: regex }, { sku: regex }];
  }

  const stockLookupPipeline: PipelineStage[] = [
    ...(options.locationId
      ? [{ $match: { locationId: new Types.ObjectId(options.locationId) } }]
      : []),
    {
      $lookup: {
        from: 'stock_locations',
        localField: 'locationId',
        foreignField: '_id',
        as: 'location',
      },
    },
    { $unwind: { path: '$location', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        locationId: { $toString: '$locationId' },
        locationName: { $ifNull: ['$location.name', 'Unknown'] },
        locationType: { $ifNull: ['$location.type', 'unknown'] },
        quantity: 1,
      },
    },
  ];

  const basePipeline: PipelineStage[] = [
    { $match: productMatch },
    {
      $lookup: {
        from: 'stock',
        localField: '_id',
        foreignField: 'productId',
        pipeline: stockLookupPipeline as Exclude<PipelineStage, PipelineStage.Merge | PipelineStage.Out>[],
        as: 'stockByLocation',
      },
    },
    {
      $addFields: {
        totalStock: { $sum: '$stockByLocation.quantity' },
      },
    },
    {
      $addFields: {
        lowStock: { $lte: ['$totalStock', '$reorderPoint'] },
      },
    },
    ...(options.onlyLowStock ? [{ $match: { lowStock: true } }] : []),
  ];

  const skip = (options.page - 1) * options.limit;

  const [result] = await Product.aggregate<{
    items: Array<{
      _id: Types.ObjectId;
      sku: string;
      name: string;
      category: string;
      pricePaise: number;
      reorderPoint: number;
      safetyStock: number;
      totalStock: number;
      lowStock: boolean;
      stockByLocation: StockByLocationItem[];
    }>;
    totalCount: Array<{ count: number }>;
  }>([
    ...basePipeline,
    {
      $facet: {
        items: [
          { $sort: options.onlyLowStock ? { totalStock: 1, name: 1 } : { name: 1 } },
          { $skip: skip },
          { $limit: options.limit },
        ],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const rawItems = result?.items ?? [];
  const total = result?.totalCount?.[0]?.count ?? 0;

  const items: InventoryItem[] = rawItems.map((doc) => ({
    productId: doc._id.toString(),
    sku: doc.sku,
    name: doc.name,
    category: doc.category,
    pricePaise: doc.pricePaise,
    priceRupees: paiseToRupees(doc.pricePaise),
    reorderPoint: doc.reorderPoint,
    safetyStock: doc.safetyStock,
    totalStock: doc.totalStock,
    lowStock: doc.lowStock,
    stockByLocation: doc.stockByLocation,
  }));

  return {
    items,
    meta: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.ceil(total / options.limit) || 1,
    },
  };
}

export async function getInventory(query: {
  search?: string;
  category?: string;
  locationId?: string;
  page: number;
  limit: number;
}) {
  return queryInventory({ ...query, onlyLowStock: false });
}

export async function getLowStockInventory(query: {
  search?: string;
  category?: string;
  locationId?: string;
  page: number;
  limit: number;
}) {
  return queryInventory({ ...query, onlyLowStock: true });
}
