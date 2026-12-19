export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  // Handle malformed or oversized JSON request bodies cleanly
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: 'Malformed JSON in request body.',
    });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      error: 'Request payload exceeds the 100kb limit.',
    });
    return;
  }

  // Handle Mongoose schema validation or cast errors safely without exposing DB internals
  if (err?.name === 'ValidationError' && !err?.statusCode) {
    res.status(400).json({
      error: 'Invalid scenario data.',
    });
    return;
  }

  if (err?.name === 'CastError') {
    res.status(400).json({
      error: 'Invalid identifier format.',
    });
    return;
  }

  const statusCode = err?.statusCode || 500;
  const responseBody = {
    error:
      statusCode === 500
        ? 'Internal Server Error'
        : err.message || 'Request failed.',
  };

  if (Array.isArray(err?.details) && err.details.length > 0) {
    responseBody.details = err.details;
  }

  if (statusCode === 500) {
    const safeMsg = String(err?.message || '').replace(/mongodb(\+srv)?:\/\/\S+/gi, '[REDACTED_URI]');
    console.error(`[Server Error] ${req.method} ${req.originalUrl}:`, safeMsg);
  }

  res.status(statusCode).json(responseBody);
}
