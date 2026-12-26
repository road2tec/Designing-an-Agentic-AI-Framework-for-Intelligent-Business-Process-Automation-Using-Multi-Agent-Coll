import mongoose, { Document, Schema, Types } from 'mongoose';

export type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'refunded';

export interface IReturn extends Document {
  orderId: Types.ObjectId;
  customerId: Types.ObjectId;
  reason: string;
  refundPaise: number;
  status: ReturnStatus;
  createdAt: Date;
  updatedAt: Date;
}

const returnSchema = new Schema<IReturn>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    refundPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'refundPaise must be an integer',
      },
    },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'refunded'],
      required: true,
      default: 'requested',
    },
  },
  {
    collection: 'returns',
    timestamps: true,
  },
);

export const Return = mongoose.model<IReturn>('Return', returnSchema);
