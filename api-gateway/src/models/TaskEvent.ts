import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITaskEvent extends Document {
  taskId: Types.ObjectId;
  userId: Types.ObjectId;
  sequence: number;
  type: string;
  status: string;
  node?: string;
  agentId?: string;
  summary: string;
  data: Record<string, unknown>;
  timestamp: Date;
}

const taskEventSchema = new Schema<ITaskEvent>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentTask',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sequence: {
      type: Number,
      required: true,
      min: 1,
    },
    type: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
    },
    node: {
      type: String,
      required: false,
    },
    agentId: {
      type: String,
      required: false,
    },
    summary: {
      type: String,
      required: true,
    },
    data: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'task_events',
  },
);

taskEventSchema.index({ taskId: 1, sequence: 1 }, { unique: true });

export const TaskEvent = mongoose.model<ITaskEvent>('TaskEvent', taskEventSchema);
