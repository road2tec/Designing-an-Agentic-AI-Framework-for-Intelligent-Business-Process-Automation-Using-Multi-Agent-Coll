import { FilterQuery, Types } from 'mongoose';
import { AuditLog, IAuditLog } from '../models/AuditLog';

export async function listAuditLogs(query: {
  taskId?: string;
  agent?: string;
  action?: string;
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IAuditLog> = {};
  if (query.taskId) {
    filter.taskId = new Types.ObjectId(query.taskId);
  }
  if (query.agent) {
    filter.agent = query.agent;
  }
  if (query.action) {
    filter.action = query.action;
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(query.limit),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}
