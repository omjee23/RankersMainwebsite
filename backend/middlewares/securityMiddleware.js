const DEFAULT_ALLOWED_ORIGINS = [
  'https://rankerspath.co.in',
  'https://www.rankerspath.co.in',
  'https://admin.rankerspath.co.in',
  'https://rankerspath.in',
  'https://www.rankerspath.in',
  'https://admin.rankerspath.in'
];

function getAllowedOrigins() {
  const fromEnv = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...fromEnv]);
}

function isOriginAllowed(origin, callback) {
  // Allow same-origin requests, curl/healthchecks, and server-to-server webhooks (no Origin header)
  if (!origin) return callback(null, true);

  const allowed = getAllowedOrigins();
  if (allowed.has(origin)) return callback(null, true);

  // In non-production environments allow localhost / 127.0.0.1 dev servers
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return callback(null, true);
  }

  const err = new Error(`CORS origin denied: ${origin}`);
  err.statusCode = 403;
  return callback(err, false);
}

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 120,
  message = 'Too many requests from this IP. Please try again shortly.'
} = {}) {
  const hits = new Map();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) hits.delete(key);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (typeof cleanup.unref === 'function') cleanup.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(ip);

    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }

    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));

    if (entry.count > max) {
      const retrySecs = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySecs));
      return res.status(429).json({
        success: false,
        message
      });
    }

    next();
  };
}

module.exports = {
  isOriginAllowed,
  securityHeaders,
  createRateLimiter
};
