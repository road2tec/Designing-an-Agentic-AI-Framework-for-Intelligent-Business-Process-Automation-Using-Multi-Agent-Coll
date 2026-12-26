import { NextFunction, Request, Response } from 'express';
import { ApprovalStatus } from '../models/Approval';
import * as approvalService from '../services/approval.service';
import { sendSuccess } from '../utils/response';

export async function listApprovals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await approvalService.listApprovals({
      status: req.query.status as ApprovalStatus | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    sendSuccess(res, 200, { approvals: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getApprovalById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const approval = await approvalService.getApprovalById(req.params.id as string);
    sendSuccess(res, 200, { approval });
  } catch (err) {
    next(err);
  }
}

export async function approveApproval(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const approval = await approvalService.decideApproval({
      approvalId: req.params.id as string,
      managerId: req.user!.id,
      decision: 'approve',
    });
    sendSuccess(res, 200, { approval });
  } catch (err) {
    next(err);
  }
}

export async function rejectApproval(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const approval = await approvalService.decideApproval({
      approvalId: req.params.id as string,
      managerId: req.user!.id,
      decision: 'reject',
      reason: req.body.reason,
    });
    sendSuccess(res, 200, { approval });
  } catch (err) {
    next(err);
  }
}
