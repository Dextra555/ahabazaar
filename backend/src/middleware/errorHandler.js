function errorHandler(error, _req, res, _next) {
  const knownPrismaErrors = {
    P2002: {
      statusCode: 409,
      code: 'DUPLICATE_CATALOG_VALUE',
      message: 'A catalog record with this unique value already exists.',
    },
    P2003: {
      statusCode: 409,
      code: 'CATALOG_RELATION_CONFLICT',
      message: 'The catalog record is still referenced by another record.',
    },
    P2025: {
      statusCode: 404,
      code: 'RECORD_NOT_FOUND',
      message: 'The requested catalog record was not found.',
    },
  }
  const prismaError = knownPrismaErrors[error.code]
  const statusCode = prismaError
    ? prismaError.statusCode
    : Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 &&
        error.statusCode < 600
      ? error.statusCode
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
        ? error.status
        : 500

  console.error(`[api] Request failed with status ${statusCode}.`)

  res.status(statusCode).json({
    error: {
      code:
        prismaError?.code ||
        (statusCode >= 500
          ? 'INTERNAL_SERVER_ERROR'
          : error.code || 'REQUEST_FAILED'),
      message:
        prismaError?.message ||
        (statusCode >= 500
          ? 'An unexpected error occurred.'
          : error.message || 'The request could not be completed.'),
    },
  })
}

module.exports = errorHandler
