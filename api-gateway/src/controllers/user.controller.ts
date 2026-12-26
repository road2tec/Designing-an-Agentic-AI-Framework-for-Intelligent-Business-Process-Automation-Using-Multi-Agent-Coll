import { NextFunction, Request, Response } from 'express';
import * as userService from '../services/user.service';
import { sendSuccess } from '../utils/response';

export async function listUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await userService.listUsers(
      req.query as unknown as Parameters<typeof userService.listUsers>[0],
    );
    sendSuccess(res, 200, { users: result.items }, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function createUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await userService.createUserByOwner(req.body);
    sendSuccess(res, 201, { user });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const user = await userService.updateUserByOwner(id, req.body);
    sendSuccess(res, 200, { user });
  } catch (err) {
    next(err);
  }
}
