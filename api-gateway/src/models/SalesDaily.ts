import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISalesDaily extends Document {
  date: Date;
  productId: Types.ObjectId;
  unitsSold: number;
  revenuePaise: number;
  createdAt: Date;
  updatedAt: Date;
}

const salesDailySchema = new Schema<ISalesDaily>(
  {
    date: {
      type: Date,
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    unitsSold: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'unitsSold must be an integer',
      },
    },
    revenuePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'revenuePaise must be an integer',
      },
    },
  },
  {
    collection: 'sales_daily',
    timestamps: true,
  },
);

salesDailySchema.index({ date: 1, productId: 1 }, { unique: true });

export const SalesDaily = mongoose.model<ISalesDaily>('SalesDaily', salesDailySchema);
