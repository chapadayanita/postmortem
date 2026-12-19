const ApiError = require('../utils/ApiError');

function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      error: messages[0] || 'Validation failed',
      details: messages,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid value for field "${err.path}"`,
    });
  }

  console.error('[Unhandled Error]', err);
  return res.status(500).json({
    error: 'Internal server error',
  });
}

module.exports = { notFoundHandler, errorHandler };
