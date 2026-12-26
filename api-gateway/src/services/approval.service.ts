import { FilterQuery, Types } from 'mongoose';
import { logger } from '../config/logger';
import { Approval, ApprovalStatus, IApproval } from '../models/Approval';
import { AuditLog } from '../models/AuditLog';
import { emitSocketEvent } from '../socket';
import { AppError } from '../utils/errors';
import { triggerApprovalResume } from './agentClient.service';

export async function listApprovals(query: {
  status?: ApprovalStatus;
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IApproval> = {};
  if (query.status) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total, pendingCount] = await Promise.all([
    Approval.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    Approval.countDocuments(filter),
    Approval.countDocuments({ status: 'pending' }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
      pendingCount,
    },
  };
}

export async function getApprovalById(approvalId: string): Promise<IApproval> {
  const approval = await Approval.findById(approvalId);
  if (!approval) {
    throw new AppError(404, 'NOT_FOUND', 'Approval not found');
  }
  return approval;
}

export async function decideApproval(input: {
  approvalId: string;
  managerId: string;
  decision: 'approve' | 'reject';
  reason?: string;
}): Promise<IApproval> {
  const existing = await Approval.findById(input.approvalId);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Approval not found');
  }

  if (existing.status !== 'pending') {
    throw new AppError(409, 'CONFLICT', 'Approval has already been decided');
  }

  const now = new Date();
  if (existing.expiresAt <= now) {
    await Approval.findOneAndUpdate(
      { _id: existing._id, status: 'pending' },
      {
        $set: {
          status: 'expired',
          reason: 'Approval expired after 24 hours.',
          decidedAt: now,
        },
      },
    );
    throw new AppError(409, 'APPROVAL_EXPIRED', 'Approval has expired');
  }

  const targetStatus: ApprovalStatus =
    input.decision === 'approve' ? 'approved' : 'rejected';

  const updated = await Approval.findOneAndUpdate(
    { _id: existing._id, status: 'pending' },
    {
      $set: {
        status: targetStatus,
        decidedBy: new Types.ObjectId(input.managerId),
        decidedAt: now,
        reason: input.reason ?? existing.reason,
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new AppError(409, 'CONFLICT', 'Approval has already been decided');
  }

  await AuditLog.create({
    taskId: updated.taskId,
    actorId: new Types.ObjectId(input.managerId),
    agent: updated.agent ?? 'governance',
    action: `approval_${targetStatus}`,
    input: { approvalId: updated._id.toString() },
    output: { status: targetStatus, reason: updated.reason ?? '' },
    timestamp: now,
  });

  emitSocketEvent({
    channel: 'approval:updated',
    roleRoom: 'role:manager',
    payload: {
      id: updated._id.toString(),
      taskId: updated.taskId.toString(),
      status: targetStatus,
      decidedBy: input.managerId,
      decidedAt: now.toISOString(),
      reason: updated.reason ?? '',
    },
  });

  // Trigger LangGraph resume; if agent-service is momentarily unavailable, background recovery resumes it
  try {
    await triggerApprovalResume(updated._id.toString());
  } catch (err) {
    logger.warn(
      { approvalId: updated._id.toString(), err: err instanceof Error ? err.message : 'resume error' },
      'Approval decided; agent-service resume deferred to recovery loop',
    );
  }

  return updated;
}
