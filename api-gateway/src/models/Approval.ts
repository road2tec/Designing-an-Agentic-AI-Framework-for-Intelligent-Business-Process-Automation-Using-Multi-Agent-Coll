import mongoose, { Document, Schema, Types } from 'mongoose';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export interface IApproval extends Document {
  taskId: Types.ObjectId;
  requestedBy?: Types.ObjectId;
  agent?: string;
  actionType: string;
  valuePaise: number;
  status: ApprovalStatus;
  executionKey?: string;
  actionPayload?: Record<string, unknown>;
  resumed?: boolean;
  decidedBy?: Types.ObjectId;
  decidedAt?: Date;
  reason?: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const approvalSchema = new Schema<IApproval>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentTask',
      required: true,
      index: true,
    },
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    agent: {
      type: String,
      required: false,
      trim: true,
    },
    actionType: {
      type: String,
      required: true,
      trim: true,
    },
    valuePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'valuePaise must be an integer',
      },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'expired'],
      required: true,
      default: 'pending',
      index: true,
    },
    executionKey: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
    },
    actionPayload: {
      type: Schema.Types.Mixed,
      required: false,
    },
    resumed: {
      type: Boolean,
      required: false,
      default: false,
    },
    decidedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    decidedAt: {
      type: Date,
      required: false,
    },
    reason: {
      type: String,
      required: false,
      trim: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    collection: 'approvals',
    timestamps: true,
  },
);

export const Approval = mongoose.model<IApproval>('Approval', approvalSchema);
