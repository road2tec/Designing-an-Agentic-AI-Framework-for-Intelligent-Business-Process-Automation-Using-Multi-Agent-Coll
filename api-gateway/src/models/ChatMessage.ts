import mongoose, { Document, Schema, Types } from 'mongoose';

export type ChatRole = 'user' | 'assistant' | 'system';

export interface IChatMessage extends Document {
  userId: Types.ObjectId;
  role: ChatRole;
  text: string;
  taskId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentTask',
      required: false,
      index: true,
    },
  },
  {
    collection: 'chat_messages',
    timestamps: true,
  },
);

export const ChatMessage = mongoose.model<IChatMessage>(
  'ChatMessage',
  chatMessageSchema,
);
