import { NextFunction, Request, Response } from 'express';
import * as auditService from '../services/audit.service';
import { sendSuccess } from '../utils/response';

export async function listAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await auditService.listAuditLogs({
      taskId: req.query.taskId as string | undefined,
      agent: req.query.agent as string | undefined,
      action: req.query.action as string | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    sendSuccess(res, 200, { auditLogs: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}
