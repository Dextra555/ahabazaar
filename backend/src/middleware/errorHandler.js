const sensitiveRequestField =
  /(?:password|token|secret|cookie|authorization|email|phone|name|address|line[12]|city|region|postalCode|countryCode)/i

function sensitiveRequestValues(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return []

  const values = []
  function collectFields(record, depth) {
    if (!record || typeof record !== 'object' || depth > 5) return
    for (const [key, value] of Object.entries(record)) {
      if (sensitiveRequestField.test(key) && typeof value === 'string' && value.length > 0) {
        values.push(value)
      } else if (value && typeof value === 'object') {
        collectFields(value, depth + 1)
      }
    }
  }
  collectFields(body, 0)
  return values.sort((left, right) => right.length - left.length)
}

function redactErrorText(value, body) {
  let text = String(value || '')
  for (const secret of sensitiveRequestValues(body)) {
    const escaped = secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = secret.length <= 2
      ? new RegExp(`\\b${escaped}\\b`, 'g')
      : new RegExp(escaped, 'g')
    text = text.replace(pattern, '[REDACTED]')
  }

  return text
    .replace(
      /\b(passwordHash|password|token|secret|cookie|authorization|email|phone|firstName|lastName|name|address|line1|line2|city|region|postalCode|countryCode)\b(\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;}]+)/gi,
      '$1$2[REDACTED]',
    )
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[REDACTED_PHONE]')
    .replace(/((?:mysql|https?):\/\/[^:/\s]+:)[^@\s/]+@/gi, '$1[REDACTED]@')
}

function logApiError(error, req, statusCode) {
  const errorName =
    typeof error?.name === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,80}$/.test(error.name)
      ? error.name
      : 'Error'
  const errorCode =
    typeof error?.code === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(error.code)
      ? error.code
      : undefined
  const stack = typeof error?.stack === 'string'
    ? error.stack
      .split('\n')
      .filter((line) => /^\s*at\s/.test(line))
      .slice(0, 30)
      .map((line) => redactErrorText(line, req.body))
    : []
  const message = redactErrorText(error?.message, req.body)
  const route = req.route?.path
    ? `${req.baseUrl || ''}${req.route.path}`
    : undefined

  console.error('[api] Request failed.', JSON.stringify({
    statusCode,
    method: req.method,
    route,
    errorName,
    errorCode,
    message,
    stack,
  }))
}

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

  logApiError(error, _req, statusCode)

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
