/**
 * server.js
 * IdeaProof API server — Express + SQLite
 *
 * Start:  node server.js
 * Dev:    npm run dev   (uses nodemon)
 * Seed:   npm run seed
 */

require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');

// Routes
const authRoutes          = require('./routes/auth');
const ideasRoutes         = require('./routes/ideas');
const commentsRoutes      = require('./routes/comments');
const notificationsRoutes = require('./routes/notifications');
const billingRoutes       = require('./routes/billing');

const app  = express();
const PORT = process.env.PORT || 4000;

// ── Security & logging ─────────────────────────────────────────────
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ── CORS ───────────────────────────────────────────────────────────
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(s => s.trim());

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, Postman, server-to-server)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Body parsing ───────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Rate limiting ──────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      200,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { error: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      20,
  message: { error: 'Too many auth attempts, please slow down.' },
});

app.use('/api', globalLimiter);
app.use('/api/auth/signin', authLimiter);
app.use('/api/auth/signup', authLimiter);

// ── Health check ───────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status:  'ok',
    service: 'ideaproof-api',
    version: '1.0.0',
    time:    new Date().toISOString(),
  });
});

// ── Routes ─────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/ideas',         ideasRoutes);
// Comments are nested under ideas
app.use('/api/ideas/:ideaId/comments', commentsRoutes);
// Standalone comment upvote
app.use('/api/comments',      commentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/billing',       billingRoutes);

// ── 404 ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// ── Global error handler ───────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  const status = err.status || 500;
  res.status(status).json({
    error:   process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// ── Start ──────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n  🚀  IdeaProof API running on http://localhost:${PORT}`);
  console.log(`  📋  Health: http://localhost:${PORT}/health`);
  console.log(`  🗄️   DB:     ${process.env.DB_PATH || './data/ideaproof.db'}`);
  console.log(`  🌍  CORS:   ${allowedOrigins.join(', ')}`);
  console.log(`  📦  Mode:   ${process.env.NODE_ENV || 'development'}\n`);
});

module.exports = app;
