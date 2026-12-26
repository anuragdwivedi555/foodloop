import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import { env } from '../config/env';

export function notFoundHandler(req: Request, res: Response) {
  return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND');
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.code, err.details);
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, `Invalid identifier format for ${err.path}`, 'INVALID_ID');
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, 400, details[0]?.message || 'Database validation error', 'VALIDATION_ERROR', details);
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return sendError(res, 409, `A record with this ${field} already exists.`, 'DUPLICATE_KEY');
  }

  console.error('[FoodLoop Error]', err);
  return sendError(
    res,
    500,
    env.isProd ? 'An unexpected server error occurred.' : err?.message || 'Internal server error',
    'INTERNAL_ERROR'
  );
}
