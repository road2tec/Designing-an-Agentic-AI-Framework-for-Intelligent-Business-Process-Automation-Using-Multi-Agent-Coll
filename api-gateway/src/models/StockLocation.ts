import mongoose, { Document, Schema } from 'mongoose';

export type StockLocationType = 'store' | 'warehouse';

export interface IStockLocation extends Document {
  name: string;
  type: StockLocationType;
  createdAt: Date;
  updatedAt: Date;
}

const stockLocationSchema = new Schema<IStockLocation>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    type: {
      type: String,
      enum: ['store', 'warehouse'],
      required: true,
    },
  },
  {
    collection: 'stock_locations',
    timestamps: true,
  },
);

export const StockLocation = mongoose.model<IStockLocation>(
  'StockLocation',
  stockLocationSchema,
);
