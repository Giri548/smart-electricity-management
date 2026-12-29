function notFound(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found'
    }
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof SyntaxError && Object.prototype.hasOwnProperty.call(err, 'body')) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'The request body contains invalid JSON'
      }
    });
  }

  const status = Number.isInteger(err.status) ? err.status : 500;
  const response = {
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: status >= 500 ? 'An unexpected server error occurred' : err.message
    }
  };

  if (process.env.NODE_ENV !== 'production' && err.details) {
    response.error.details = err.details;
  }

  res.status(status).json(response);
}

module.exports = { notFound, errorHandler };
