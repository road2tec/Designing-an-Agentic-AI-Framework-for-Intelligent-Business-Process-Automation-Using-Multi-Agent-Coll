import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { AppError, ErrorDetail } from '../utils/errors';

interface ValidationSchemas {
  body?: ZodSchema;
  params?: ZodSchema;
  query?: ZodSchema;
}

function formatZodIssues(err: ZodError, location: string): ErrorDetail[] {
  return err.issues.map((issue) => ({
    field: issue.path.length > 0 ? `${location}.${issue.path.join('.')}` : location,
    message: issue.message,
  }));
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ErrorDetail[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues(result.error, 'params'));
      } else {
        req.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues(result.error, 'query'));
      } else {
        req.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues(result.error, 'body'));
      } else {
        req.body = result.data;
      }
    }

    if (details.length > 0) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
      return;
    }

    next();
  };
}
