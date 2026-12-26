import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStock extends Document {
  productId: Types.ObjectId;
  locationId: Types.ObjectId;
  quantity: number;
  createdAt: Date;
  updatedAt: Date;
}

const stockSchema = new Schema<IStock>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'StockLocation',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be a non-negative integer',
      },
    },
  },
  {
    collection: 'stock',
    timestamps: true,
  },
);

stockSchema.index({ productId: 1, locationId: 1 }, { unique: true });

export const Stock = mongoose.model<IStock>('Stock', stockSchema);
