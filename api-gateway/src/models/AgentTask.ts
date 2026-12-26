import mongoose, { Document, Schema, Types } from 'mongoose';

export type RiskLevel = 'low' | 'medium' | 'high';
export type AgentTaskStatus =
  | 'RECEIVED'
  | 'ROUTED'
  | 'REASONING'
  | 'AWAITING_APPROVAL'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'FAILED';

export interface IAgentTask extends Document {
  userId: Types.ObjectId;
  userRole: string;
  idempotencyKey: string;
  text: string;
  intent: string;
  agent: string;
  routingMethod?: string;
  routingScore?: number;
  demoMode: boolean;
  riskLevel: RiskLevel;
  status: AgentTaskStatus;
  stepsUsed: number;
  lastEventSequence: number;
  resultSummary?: string;
  errorCode?: string;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const agentTaskSchema = new Schema<IAgentTask>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userRole: {
      type: String,
      required: true,
      default: 'staff',
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    intent: {
      type: String,
      required: true,
      trim: true,
      default: 'pending',
    },
    agent: {
      type: String,
      required: true,
      trim: true,
      default: 'unassigned',
    },
    routingMethod: {
      type: String,
      required: false,
    },
    routingScore: {
      type: Number,
      required: false,
    },
    demoMode: {
      type: Boolean,
      required: true,
      default: false,
    },
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high'],
      required: true,
      default: 'low',
    },
    status: {
      type: String,
      enum: [
        'RECEIVED',
        'ROUTED',
        'REASONING',
        'AWAITING_APPROVAL',
        'EXECUTING',
        'COMPLETED',
        'REJECTED',
        'FAILED',
      ],
      required: true,
      default: 'RECEIVED',
      index: true,
    },
    stepsUsed: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'stepsUsed must be an integer',
      },
    },
    lastEventSequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    resultSummary: {
      type: String,
      required: false,
    },
    errorCode: {
      type: String,
      required: false,
    },
    errorMessage: {
      type: String,
      required: false,
    },
  },
  {
    collection: 'agent_tasks',
    timestamps: true,
  },
);

agentTaskSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });

export const AgentTask = mongoose.model<IAgentTask>('AgentTask', agentTaskSchema);
