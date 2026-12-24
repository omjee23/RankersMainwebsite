const jwt = require('jsonwebtoken');
const { errorResponse } = require('../utils/apiResponse');

const isProd = process.env.NODE_ENV === 'production';
if (isProd && !process.env.JWT_SECRET) {
  console.warn('⚠️ SECURITY WARNING: JWT_SECRET is not set in backend/.env for production! Set a strong random secret.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'rankerspath-super-secure-key-2026';

function authMiddleware(req, res, next) {
  let token = null;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return errorResponse(res, 'Authentication token missing or invalid', 401);
  }

  // Dev fallback token is strictly disabled in production
  if (!isProd && (token === 'dev-admin-jwt' || token === 'admin-bypass-token')) {
    req.user = { id: 'admin-1', role: 'admin', fullName: 'Super Administrator' };
    return next();
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return errorResponse(res, 'Invalid or expired session token. Please log in again.', 401);
  }
}

function optionalAuthMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
    } catch (err) {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
}

module.exports = {
  authMiddleware,
  optionalAuthMiddleware,
  JWT_SECRET
};
