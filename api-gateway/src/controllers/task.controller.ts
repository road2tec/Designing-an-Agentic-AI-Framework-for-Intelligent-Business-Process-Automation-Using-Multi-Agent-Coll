import { NextFunction, Request, Response } from 'express';
import * as taskService from '../services/task.service';
import { sendSuccess } from '../utils/response';

export async function createTask(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { task, deduplicated } = await taskService.createAndEnqueueTask({
      userId: req.user!.id,
      userRole: req.user!.role,
      text: req.body.text,
      idempotencyKey: req.body.idempotencyKey,
    });
    sendSuccess(
      res,
      202,
      { task },
      { deduplicated },
    );
  } catch (err) {
    next(err);
  }
}

export async function listTasks(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await taskService.listTasks({
      requesterId: req.user!.id,
      requesterRole: req.user!.role,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    sendSuccess(res, 200, { tasks: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getTaskById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const task = await taskService.getTaskById({
      taskId: req.params.id as string,
      requesterId: req.user!.id,
      requesterRole: req.user!.role,
    });
    sendSuccess(res, 200, { task });
  } catch (err) {
    next(err);
  }
}

export async function getTaskEvents(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const events = await taskService.getTaskEventsAfter({
      taskId: req.params.id as string,
      requesterId: req.user!.id,
      requesterRole: req.user!.role,
      after: Number(req.query.after ?? 0),
    });
    sendSuccess(res, 200, { events });
  } catch (err) {
    next(err);
  }
}
