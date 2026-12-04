function createIpRateLimit({
  limit = 8,
  windowMs = 15 * 60 * 1000,
  code = 'AUTH_RATE_LIMITED',
  message = 'Too many authentication attempts. Try again later.',
} = {}) {
  const attempts = new Map()

  function rateLimit(req, res, next) {
    const now = Date.now()
    for (const [ip, entry] of attempts) {
      if (entry.expiresAt <= now) attempts.delete(ip)
    }

    const key = req.ip || 'unknown'
    const current = attempts.get(key)
    if (current && current.count >= limit) {
      return res.status(429).json({
        error: { code, message },
      })
    }

    const entry =
      current && current.expiresAt > now
        ? current
        : { count: 0, expiresAt: now + windowMs }
    entry.count += 1
    attempts.set(key, entry)
    return next()
  }

  rateLimit.reset = (key) => attempts.delete(key || 'unknown')
  return rateLimit
}

module.exports = createIpRateLimit
