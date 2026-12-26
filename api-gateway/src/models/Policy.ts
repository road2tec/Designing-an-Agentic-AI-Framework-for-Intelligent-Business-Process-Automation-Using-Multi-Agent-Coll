import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPolicy extends Document {
  key: string;
  value: unknown;
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const policySchema = new Schema<IPolicy>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    collection: 'policies',
    timestamps: true,
  },
);

export const Policy = mongoose.model<IPolicy>('Policy', policySchema);
