import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProduct extends Document {
  sku: string;
  name: string;
  category: string;
  description: string;
  pricePaise: number;
  reorderPoint: number;
  safetyStock: number;
  preferredSupplierId?: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    pricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'pricePaise must be an integer',
      },
    },
    reorderPoint: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'reorderPoint must be an integer',
      },
    },
    safetyStock: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'safetyStock must be an integer',
      },
    },
    preferredSupplierId: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      required: false,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    collection: 'products',
    timestamps: true,
  },
);

productSchema.index({ name: 'text', description: 'text', category: 'text' });
productSchema.index({ isActive: 1, category: 1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);
