import mongoose, { Document, Schema } from 'mongoose';

export interface IKnowledgeChunk extends Document {
  source: string;
  title: string;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeChunkSchema = new Schema<IKnowledgeChunk>(
  {
    source: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    collection: 'knowledge_chunks',
    timestamps: true,
  },
);

knowledgeChunkSchema.index({ title: 'text', text: 'text' });

export const KnowledgeChunk = mongoose.model<IKnowledgeChunk>(
  'KnowledgeChunk',
  knowledgeChunkSchema,
);
