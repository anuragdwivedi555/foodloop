import { Response } from 'express';

export interface ApiSuccess<T = unknown> {
  success: true;
  message?: string;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiFailure {
  success: false;
  message: string;
  code: string;
  details?: unknown;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  message?: string,
  meta?: Record<string, unknown>
) {
  const payload: ApiSuccess<T> = { success: true, data };
  if (message) payload.message = message;
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code = 'ERROR',
  details?: unknown
) {
  const payload: ApiFailure = { success: false, message, code };
  if (details !== undefined) payload.details = details;
  return res.status(statusCode).json(payload);
}
