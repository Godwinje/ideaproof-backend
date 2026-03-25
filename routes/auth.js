/**
 * routes/auth.js
 * POST /api/auth/signup   — register
 * POST /api/auth/signin   — login
 * GET  /api/auth/me       — get current user (protected)
 * PUT  /api/auth/me       — update profile (protected)
 * PUT  /api/auth/password — change password (protected)
 */

const express  = require('express');
const bcrypt   = require('bcryptjs');
const { body } = require('express-validator');
const db       = require('../db/database');
const { requireAuth, signToken } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

/* helpers */
const safeUser = (u) => ({
  id:        u.id,
  name:      u.name,
  username:  u.username,
  email:     u.email,
  bio:       u.bio,
  initials:  u.initials,
  plan:      u.plan,
  createdAt: u.created_at,
});

const makeInitials = (name = '') =>
  name.trim().split(/\s+/).map(w => w[0] || '').join('').toUpperCase().slice(0, 2) || 'XX';

/* ── POST /signup ─────────────────────────────────────────────────── */
router.post(
  '/signup',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('username')
      .optional()
      .trim()
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Username may only contain letters, numbers, underscores'),
  ],
  validate,
  async (req, res) => {
    try {
      const { name, email, password, username, bio = '' } = req.body;

      // Check duplicate email
      const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existingEmail) {
        return res.status(409).json({ error: 'Email already in use' });
      }

      // Derive username if not provided
      const baseUsername = username || email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
      let finalUsername  = baseUsername;
      let suffix = 1;
      while (db.prepare('SELECT id FROM users WHERE username = ?').get(finalUsername)) {
        finalUsername = `${baseUsername}${suffix++}`;
      }

      const hashed   = await bcrypt.hash(password, 12);
      const initials = makeInitials(name);

      const insert = db.prepare(`
        INSERT INTO users (name, username, email, password, bio, initials, plan)
        VALUES (?, ?, ?, ?, ?, ?, 'free')
      `);
      const result = insert.run(name, finalUsername, email, hashed, bio, initials);

      const user  = db.prepare('SELECT * FROM users WHERE rowid = ?').get(result.lastInsertRowid);
      const token = signToken(user.id);

      return res.status(201).json({ token, user: safeUser(user) });
    } catch (err) {
      console.error('[signup]', err.message);
      return res.status(500).json({ error: 'Server error during signup' });
    }
  }
);

/* ── POST /signin ─────────────────────────────────────────────────── */
router.post(
  '/signin',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  async (req, res) => {
    try {
      const { email, password } = req.body;

      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const match = await bcrypt.compare(password, user.password);
      if (!match) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = signToken(user.id);
      return res.json({ token, user: safeUser(user) });
    } catch (err) {
      console.error('[signin]', err.message);
      return res.status(500).json({ error: 'Server error during signin' });
    }
  }
);

/* ── GET /me ──────────────────────────────────────────────────────── */
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: safeUser(req.user) });
});

/* ── PUT /me ──────────────────────────────────────────────────────── */
router.put(
  '/me',
  requireAuth,
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be blank'),
    body('username')
      .optional()
      .trim()
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Username may only contain letters, numbers, underscores'),
    body('bio').optional().trim(),
  ],
  validate,
  (req, res) => {
    try {
      const { name, username, bio } = req.body;

      if (username && username !== req.user.username) {
        const conflict = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, req.user.id);
        if (conflict) return res.status(409).json({ error: 'Username already taken' });
      }

      const updates = {
        name:     name     ?? req.user.name,
        username: username ?? req.user.username,
        bio:      bio      ?? req.user.bio,
        initials: makeInitials(name ?? req.user.name),
      };

      db.prepare(`
        UPDATE users SET name=?, username=?, bio=?, initials=?, updated_at=datetime('now') WHERE id=?
      `).run(updates.name, updates.username, updates.bio, updates.initials, req.user.id);

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      return res.json({ user: safeUser(updated) });
    } catch (err) {
      console.error('[update-me]', err.message);
      return res.status(500).json({ error: 'Server error updating profile' });
    }
  }
);

/* ── PUT /password ────────────────────────────────────────────────── */
router.put(
  '/password',
  requireAuth,
  [
    body('currentPassword').notEmpty().withMessage('Current password required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  validate,
  async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const full = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

      const match = await bcrypt.compare(currentPassword, full.password);
      if (!match) return res.status(401).json({ error: 'Current password is incorrect' });

      const hashed = await bcrypt.hash(newPassword, 12);
      db.prepare("UPDATE users SET password=?, updated_at=datetime('now') WHERE id=?")
        .run(hashed, req.user.id);

      return res.json({ message: 'Password updated successfully' });
    } catch (err) {
      console.error('[change-password]', err.message);
      return res.status(500).json({ error: 'Server error changing password' });
    }
  }
);

/* ── DELETE /me ────────────────────────────────────────────────────── */
router.delete('/me', requireAuth, async (req, res) => {
  try {
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    return res.json({ message: 'Account deleted' });
  } catch (err) {
    console.error('[delete-account]', err.message);
    return res.status(500).json({ error: 'Server error deleting account' });
  }
});

module.exports = router;
