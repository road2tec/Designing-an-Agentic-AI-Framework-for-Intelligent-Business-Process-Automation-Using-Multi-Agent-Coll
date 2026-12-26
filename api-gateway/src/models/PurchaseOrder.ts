import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPurchaseOrderItem {
  productId: Types.ObjectId;
  quantity: number;
  unitPricePaise: number;
}

export type PurchaseOrderStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'ordered'
  | 'received'
  | 'rejected';

export interface IPurchaseOrder extends Document {
  supplierId: Types.ObjectId;
  items: IPurchaseOrderItem[];
  totalPaise: number;
  status: PurchaseOrderStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const purchaseOrderItemSchema = new Schema<IPurchaseOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'quantity must be an integer' },
    },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'unitPricePaise must be an integer' },
    },
  },
  { _id: false },
);

const purchaseOrderSchema = new Schema<IPurchaseOrder>(
  {
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
      index: true,
    },
    items: {
      type: [purchaseOrderItemSchema],
      required: true,
      validate: {
        validator: (items: IPurchaseOrderItem[]) => items.length > 0,
        message: 'Purchase order must contain at least one item',
      },
    },
    totalPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'totalPaise must be an integer',
      },
    },
    status: {
      type: String,
      enum: ['draft', 'pending_approval', 'approved', 'ordered', 'received', 'rejected'],
      required: true,
      default: 'pending_approval',
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    collection: 'purchase_orders',
    timestamps: true,
  },
);

export const PurchaseOrder = mongoose.model<IPurchaseOrder>(
  'PurchaseOrder',
  purchaseOrderSchema,
);
