/**
 * db/database.js
 * Initialises the SQLite database, creates all tables if they don't exist,
 * and exports a single shared `db` instance used everywhere in the app.
 */

const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

const DB_PATH  = process.env.DB_PATH || './data/ideaproof.db';
const fullPath = path.resolve(DB_PATH);

// Make sure the data directory exists
fs.mkdirSync(path.dirname(fullPath), { recursive: true });

const db = new Database(fullPath);

// Performance tuning
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('synchronous = NORMAL');

// ── Schema ────────────────────────────────────────────────────────────────

db.exec(`
  /* ── Users ── */
  CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    name        TEXT NOT NULL,
    username    TEXT NOT NULL UNIQUE,
    email       TEXT NOT NULL UNIQUE,
    password    TEXT NOT NULL,
    bio         TEXT DEFAULT '',
    initials    TEXT NOT NULL DEFAULT 'XX',
    plan        TEXT NOT NULL DEFAULT 'free' CHECK(plan IN ('free','pro')),
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  /* ── Ideas ── */
  CREATE TABLE IF NOT EXISTS ideas (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    title           TEXT NOT NULL,
    problem         TEXT NOT NULL,
    category        TEXT NOT NULL CHECK(category IN ('SaaS','HealthTech','EdTech','FinTech','Other')),
    target_market   TEXT NOT NULL CHECK(target_market IN ('B2B','B2C','B2B2C','Marketplace')),
    target_audience TEXT NOT NULL DEFAULT '',
    competitors     TEXT DEFAULT '',
    is_public       INTEGER NOT NULL DEFAULT 1,
    status          TEXT NOT NULL DEFAULT 'in-review'
                        CHECK(status IN ('in-review','validated','needs-work','trending','pending')),
    author_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    submitted_days  INTEGER NOT NULL DEFAULT 0,
    votes           INTEGER NOT NULL DEFAULT 0,
    score           INTEGER NOT NULL DEFAULT 0,
    ai_score        INTEGER NOT NULL DEFAULT 0,
    sentiment_score INTEGER NOT NULL DEFAULT 0,
    community_score INTEGER NOT NULL DEFAULT 0,
    score_label     TEXT NOT NULL DEFAULT 'Pending',
    vote_trend      TEXT NOT NULL DEFAULT '[]',
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  /* ── Votes (one per user per idea) ── */
  CREATE TABLE IF NOT EXISTS votes (
    id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    idea_id    TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, idea_id)
  );

  /* ── Comments ── */
  CREATE TABLE IF NOT EXISTS comments (
    id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    idea_id      TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    author_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text         TEXT NOT NULL,
    upvotes      INTEGER NOT NULL DEFAULT 0,
    border_color TEXT NOT NULL DEFAULT 'border-[#534AB7]',
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  /* ── Comment upvotes (one per user per comment) ── */
  CREATE TABLE IF NOT EXISTS comment_upvotes (
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    PRIMARY KEY(user_id, comment_id)
  );

  /* ── Notifications ── */
  CREATE TABLE IF NOT EXISTS notifications (
    id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    time       TEXT NOT NULL DEFAULT 'just now',
    is_read    INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  /* ── Indexes ── */
  CREATE INDEX IF NOT EXISTS idx_ideas_author    ON ideas(author_id);
  CREATE INDEX IF NOT EXISTS idx_ideas_status    ON ideas(status);
  CREATE INDEX IF NOT EXISTS idx_ideas_category  ON ideas(category);
  CREATE INDEX IF NOT EXISTS idx_votes_idea      ON votes(idea_id);
  CREATE INDEX IF NOT EXISTS idx_votes_user      ON votes(user_id);
  CREATE INDEX IF NOT EXISTS idx_comments_idea   ON comments(idea_id);
  CREATE INDEX IF NOT EXISTS idx_notifs_user     ON notifications(user_id);
`);

module.exports = db;
