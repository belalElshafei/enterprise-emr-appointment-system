import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle Mongoose duplicate key error (11000)
  if (err.code === 11000) {
    let message = 'Duplicate key conflict';
    if (err.keyPattern && (err.keyPattern.doctor || err.keyPattern.slotStart)) {
      message = 'Slot already booked';
    } else if (err.keyValue) {
      const field = Object.keys(err.keyValue)[0];
      message = `${field} already exists: ${err.keyValue[field]}`;
    }
    error = new ApiError(409, message);
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    const message = `Invalid ${err.path}: ${err.value}`;
    error = new ApiError(400, message);
  }

  // Handle Mongoose ValidationError
  if (err.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors || {})[0]?.message || err.message;
    error = new ApiError(400, firstMessage);
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Invalid authentication token');
  } else if (err.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Authentication token has expired');
  }

  // Handle Zod validation error
  if (err.name === 'ZodError') {
    const formattedErrors = err.errors?.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    })) || [];
    error = new ApiError(422, 'Validation failed', formattedErrors);
  }

  const statusCode = error.statusCode || 500;
  const isProd = env.NODE_ENV === 'production';

  // Do not leak internal details in production
  const safeMessage = (statusCode >= 500 && isProd)
    ? 'Internal server error'
    : error.message || 'An unexpected error occurred';

  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, {
      stack: err.stack,
    });
  } else {
    logger.warn(`${req.method} ${req.originalUrl} - ${statusCode} - ${safeMessage}`);
  }

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
    data: {},
    meta: {
      ...(error.errors && error.errors.length > 0 ? { errors: error.errors } : {}),
    },
  });
};
