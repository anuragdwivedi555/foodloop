import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { AppError } from '../utils/errors';

export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const first = result.error.issues[0];
      return next(
        new AppError(
          400,
          first ? `${first.path.join('.') || 'Input'}: ${first.message}` : 'Validation failed',
          'VALIDATION_ERROR',
          formatZodErrors(result.error)
        )
      );
    }
    req.body = result.data;
    return next();
  };
}

export function validateQuery(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new AppError(400, 'Invalid query parameters', 'VALIDATION_ERROR', formatZodErrors(result.error))
      );
    }
    req.query = result.data;
    return next();
  };
}

function formatZodErrors(error: ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}
