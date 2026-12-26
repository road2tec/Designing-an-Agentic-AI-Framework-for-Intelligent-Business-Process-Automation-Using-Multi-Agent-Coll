import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAuditLog extends Document {
  taskId?: Types.ObjectId;
  actorId?: Types.ObjectId;
  agent: string;
  action: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentTask',
      required: false,
      index: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      index: true,
    },
    agent: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    input: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    output: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'audit_logs',
    timestamps: true,
  },
);

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
