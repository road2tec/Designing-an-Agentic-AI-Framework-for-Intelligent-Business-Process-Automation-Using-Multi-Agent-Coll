import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISupplierProduct extends Document {
  supplierId: Types.ObjectId;
  productId: Types.ObjectId;
  unitPricePaise: number;
  createdAt: Date;
  updatedAt: Date;
}

const supplierProductSchema = new Schema<ISupplierProduct>(
  {
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'unitPricePaise must be an integer',
      },
    },
  },
  {
    collection: 'supplier_products',
    timestamps: true,
  },
);

supplierProductSchema.index({ supplierId: 1, productId: 1 }, { unique: true });

export const SupplierProduct = mongoose.model<ISupplierProduct>(
  'SupplierProduct',
  supplierProductSchema,
);
