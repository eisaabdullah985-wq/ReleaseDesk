import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function getDuplicateKeyMessage(err) {
  const keyPattern = err.keyPattern || {};
  const errMsg = err.message || '';

  if (errMsg.includes('unique_version_per_service') || (keyPattern.serviceId && keyPattern.version)) {
    return 'That version already exists for this service.';
  }
  if (errMsg.includes('unique_active_production_per_service')) {
    return 'Another release is already in production for this service.';
  }
  if (errMsg.includes('unique_active_staging_per_service')) {
    return 'Another release is already in staging for this service.';
  }
  if (keyPattern.email) {
    return 'An account with this email already exists.';
  }
  if (keyPattern.ownerId && keyPattern.name) {
    return 'You already have a service with that name.';
  }
  return 'A record with those unique values already exists.';
}

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err instanceof ZodError) {
    statusCode = 400;
    details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    message = details[0]?.message || 'Validation failed';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'ID'} value.`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    message = details[0]?.message || 'Validation failed';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = getDuplicateKeyMessage(err);
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired token.';
  }

  if (statusCode >= 500 && env.nodeEnv === 'production') {
    message = 'Something went wrong on the server.';
  }

  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    if (env.nodeEnv === 'production') {
      console.error('[ServerError]', {
        name: err.name,
        message: err.message,
        statusCode,
      });
    } else {
      console.error('[ServerError]', err);
    }
  }

  return res.status(statusCode).json({
    error: {
      message,
      ...(details ? { details } : {}),
    },
  });
}
