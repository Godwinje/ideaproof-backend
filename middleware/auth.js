/**
 * middleware/auth.js
 * Verifies the Bearer JWT in Authorization header.
 * Attaches decoded user payload to req.user.
 * Use `requireAuth` on protected routes, `optionalAuth` where auth is optional.
 */

const jwt = require('jsonwebtoken');
const db  = require('../db/database');

const SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

/**
 * Decode & verify token, attach req.user, call next().
 * Responds 401 if token is missing or invalid.
 */
const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, SECRET);

    // Confirm user still exists in DB
    const user = db
      .prepare('SELECT id, name, username, email, bio, initials, plan FROM users WHERE id = ?')
      .get(decoded.userId);

    if (!user) {
      return res.status(401).json({ error: 'User no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

/**
 * Same as requireAuth but doesn't block the request if no token is present.
 * req.user will be null when not authenticated.
 */
const optionalAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, SECRET);
    const user = db
      .prepare('SELECT id, name, username, email, bio, initials, plan FROM users WHERE id = ?')
      .get(decoded.userId);
    req.user = user || null;
  } catch {
    req.user = null;
  }
  next();
};

/**
 * Generate a signed JWT for a given userId.
 */
const signToken = (userId) =>
  jwt.sign({ userId }, SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

module.exports = { requireAuth, optionalAuth, signToken };
