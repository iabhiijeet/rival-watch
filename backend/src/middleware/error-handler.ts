import type { ErrorRequestHandler } from 'express';

import { logger } from '../config/logger.js';
import type { ApiErrorResponse } from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let appError = error instanceof AppError ? error : undefined;
  if (!appError && error && typeof error === 'object' && 'code' in error) {
    if (error.code === 'P2025') appError = new AppError('Record not found', 404, 'NOT_FOUND');
    if (error.code === 'P2002')
      appError = new AppError('A record with these identifiers already exists', 409, 'CONFLICT');
    if (error.code === 'P2003')
      appError = new AppError('A related record does not exist', 400, 'INVALID_RELATION');
  }
  if (!appError && error instanceof SyntaxError && 'status' in error && error.status === 400) {
    appError = new AppError('Request body must be valid JSON', 400, 'INVALID_JSON');
  }
  if (!appError && error instanceof Error && 'status' in error && error.status === 413) {
    appError = new AppError('Request body is too large', 413, 'PAYLOAD_TOO_LARGE');
  }

  const statusCode = appError?.statusCode ?? 500;
  const requestId = String(res.locals.requestId);
  if (statusCode >= 500) {
    // Do not serialize request bodies, cookies, or provider keys.
    logger.error({ err: error, requestId, method: req.method }, 'Request failed');
  }

  const body: ApiErrorResponse = {
    error: {
      code: statusCode >= 500 ? 'INTERNAL_ERROR' : (appError?.code ?? 'INTERNAL_ERROR'),
      message:
        statusCode >= 500
          ? 'An unexpected error occurred'
          : (appError?.message ?? 'Request failed'),
      requestId,
      ...(appError?.details && statusCode < 500 ? { details: appError.details } : {}),
    },
  };
  res.status(statusCode).json(body);
};
