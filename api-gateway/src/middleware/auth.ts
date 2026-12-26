import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, UserRole } from '../models/User';
import { AppError } from '../utils/errors';

interface JwtPayload {
  sub: string;
  role: UserRole;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing');
    }

    let decoded: JwtPayload;
    try {
      const verified = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ['HS256'],
      });
      if (typeof verified === 'string' || !verified.sub) {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token');
      }
      decoded = verified as unknown as JwtPayload;
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account not found');
    }

    if (!user.isActive) {
      throw new AppError(401, 'ACCOUNT_DISABLED', 'User account is disabled');
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
    };

    next();
  } catch (err) {
    next(err);
  }
}
