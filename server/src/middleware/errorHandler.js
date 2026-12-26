export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.status || (err.name === 'ZodError' ? 400 : 500);
  const message =
    err.name === 'ZodError'
      ? err.issues?.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`).join('; ') || 'Validation error'
      : err.message || 'Internal server error';

  if (status >= 500) {
    console.error('[CareerAtlas Server Error]', err);
  }
  res.status(status).json({
    error: message,
    details: err.details || undefined,
  });
}
