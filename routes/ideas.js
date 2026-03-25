/**
 * routes/ideas.js
 *
 * GET    /api/ideas              — list (search, filter, sort, paginate)
 * GET    /api/ideas/mine         — current user's ideas
 * POST   /api/ideas              — create idea (auth required)
 * GET    /api/ideas/:id          — get single idea
 * PUT    /api/ideas/:id          — update idea (owner only)
 * DELETE /api/ideas/:id          — delete idea (owner only)
 * POST   /api/ideas/:id/vote     — toggle vote (auth required)
 * GET    /api/ideas/:id/votes    — vote count + whether user voted
 */

const express  = require('express');
const { body, query } = require('express-validator');
const db       = require('../db/database');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

/* ── helpers ──────────────────────────────────────────────────────── */
const CATEGORIES = ['SaaS', 'HealthTech', 'EdTech', 'FinTech', 'Other'];
const MARKETS    = ['B2B', 'B2C', 'B2B2C', 'Marketplace'];

/** Compute a simple AI-like score (deterministic mock) */
const computeScores = (votes, commentCount) => {
  const communityScore = Math.min(100, Math.round(votes * 0.6 + Math.random() * 5));
  const sentimentScore = Math.min(100, Math.round(commentCount * 3 + 50 + Math.random() * 10));
  const aiScore        = Math.min(100, Math.round(55 + Math.random() * 35));
  const score          = Math.round(communityScore * 0.4 + sentimentScore * 0.3 + aiScore * 0.3);
  const scoreLabel =
    score >= 80 ? 'High market fit' :
    score >= 60 ? 'Medium market fit' :
    score >= 40 ? 'Low market fit'  : 'Needs work';
  return { communityScore, sentimentScore, aiScore, score, scoreLabel };
};

/** Attach author info + voted flag to a raw idea row */
const enrichIdea = (row, userId = null) => {
  const author  = db.prepare('SELECT name, username FROM users WHERE id = ?').get(row.author_id);
  const voted   = userId
    ? !!db.prepare('SELECT 1 FROM votes WHERE user_id=? AND idea_id=?').get(userId, row.id)
    : false;
  const commentCount = db.prepare('SELECT COUNT(*) as c FROM comments WHERE idea_id=?').get(row.id)?.c || 0;

  let voteTrend = [];
  try { voteTrend = JSON.parse(row.vote_trend); } catch { voteTrend = new Array(30).fill(0); }

  return {
    id:             row.id,
    title:          row.title,
    problem:        row.problem,
    category:       row.category,
    targetMarket:   row.target_market,
    targetAudience: row.target_audience,
    competitors:    row.competitors,
    isPublic:       !!row.is_public,
    status:         row.status,
    authorId:       row.author_id,
    authorName:     author?.name || 'Unknown',
    submittedDays:  row.submitted_days,
    votes:          row.votes,
    comments:       commentCount,
    score:          row.score,
    aiScore:        row.ai_score,
    sentimentScore: row.sentiment_score,
    communityScore: row.community_score,
    scoreLabel:     row.score_label,
    voteTrend,
    voted,
    createdAt:      row.created_at,
  };
};

/* ── GET /ideas ───────────────────────────────────────────────────── */
router.get(
  '/',
  optionalAuth,
  [
    query('category').optional().isIn([...CATEGORIES, 'All']),
    query('sort').optional().isIn(['trending', 'newest', 'score']),
    query('search').optional().trim(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validate,
  (req, res) => {
    try {
      const { category, sort = 'trending', search = '', page = 1, limit = 20 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);
      const userId = req.user?.id || null;

      // Build WHERE
      const conditions = ["(is_public = 1 OR author_id = ?)"];
      const params     = [userId || ''];

      if (category && category !== 'All') {
        conditions.push('category = ?');
        params.push(category);
      }
      if (search) {
        conditions.push('(title LIKE ? OR problem LIKE ? OR target_audience LIKE ?)');
        const like = `%${search}%`;
        params.push(like, like, like);
      }

      // Build ORDER BY
      const orderMap = {
        trending: 'votes DESC',
        newest:   'created_at DESC',
        score:    'score DESC',
      };
      const orderBy = orderMap[sort] || 'votes DESC';

      const where = conditions.join(' AND ');
      const rows  = db.prepare(`SELECT * FROM ideas WHERE ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
                      .all(...params, parseInt(limit), offset);
      const total = db.prepare(`SELECT COUNT(*) as c FROM ideas WHERE ${where}`).get(...params).c;

      return res.json({
        ideas:      rows.map(r => enrichIdea(r, userId)),
        pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
      });
    } catch (err) {
      console.error('[GET /ideas]', err.message);
      return res.status(500).json({ error: 'Failed to fetch ideas' });
    }
  }
);

/* ── GET /ideas/mine ──────────────────────────────────────────────── */
router.get('/mine', requireAuth, (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM ideas WHERE author_id = ? ORDER BY created_at DESC').all(req.user.id);
    return res.json({ ideas: rows.map(r => enrichIdea(r, req.user.id)) });
  } catch (err) {
    console.error('[GET /ideas/mine]', err.message);
    return res.status(500).json({ error: 'Failed to fetch your ideas' });
  }
});

/* ── POST /ideas ──────────────────────────────────────────────────── */
router.post(
  '/',
  requireAuth,
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('problem').trim().notEmpty().withMessage('Problem statement is required'),
    body('category').isIn(CATEGORIES).withMessage('Invalid category'),
    body('targetMarket').isIn(MARKETS).withMessage('Invalid target market'),
    body('targetAudience').trim().notEmpty().withMessage('Target audience is required'),
    body('competitors').optional().trim(),
    body('isPublic').optional().isBoolean(),
  ],
  validate,
  (req, res) => {
    try {
      const { title, problem, category, targetMarket, targetAudience, competitors = '', isPublic = true } = req.body;
      const voteTrend = JSON.stringify(new Array(30).fill(0));

      const result = db.prepare(`
        INSERT INTO ideas
          (title, problem, category, target_market, target_audience, competitors,
           is_public, author_id, vote_trend)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(title, problem, category, targetMarket, targetAudience, competitors,
             isPublic ? 1 : 0, req.user.id, voteTrend);

      const idea = db.prepare('SELECT * FROM ideas WHERE rowid = ?').get(result.lastInsertRowid);

      // Notify author
      db.prepare(`INSERT INTO notifications (user_id, text, time) VALUES (?, ?, ?)`)
        .run(req.user.id, `Your idea "${title}" has been submitted for validation`, 'just now');

      return res.status(201).json({ idea: enrichIdea(idea, req.user.id) });
    } catch (err) {
      console.error('[POST /ideas]', err.message);
      return res.status(500).json({ error: 'Failed to create idea' });
    }
  }
);

/* ── GET /ideas/:id ───────────────────────────────────────────────── */
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Idea not found' });
    if (!row.is_public && row.author_id !== req.user?.id) {
      return res.status(403).json({ error: 'This idea is private' });
    }
    return res.json({ idea: enrichIdea(row, req.user?.id || null) });
  } catch (err) {
    console.error('[GET /ideas/:id]', err.message);
    return res.status(500).json({ error: 'Failed to fetch idea' });
  }
});

/* ── PUT /ideas/:id ───────────────────────────────────────────────── */
router.put(
  '/:id',
  requireAuth,
  [
    body('title').optional().trim().notEmpty(),
    body('problem').optional().trim().notEmpty(),
    body('category').optional().isIn(CATEGORIES),
    body('targetMarket').optional().isIn(MARKETS),
    body('targetAudience').optional().trim().notEmpty(),
    body('competitors').optional().trim(),
    body('isPublic').optional().isBoolean(),
  ],
  validate,
  (req, res) => {
    try {
      const idea = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
      if (!idea) return res.status(404).json({ error: 'Idea not found' });
      if (idea.author_id !== req.user.id) return res.status(403).json({ error: 'Not your idea' });

      const { title, problem, category, targetMarket, targetAudience, competitors, isPublic } = req.body;

      db.prepare(`
        UPDATE ideas SET
          title           = COALESCE(?, title),
          problem         = COALESCE(?, problem),
          category        = COALESCE(?, category),
          target_market   = COALESCE(?, target_market),
          target_audience = COALESCE(?, target_audience),
          competitors     = COALESCE(?, competitors),
          is_public       = COALESCE(?, is_public),
          updated_at      = datetime('now')
        WHERE id = ?
      `).run(
        title        ?? null,
        problem      ?? null,
        category     ?? null,
        targetMarket ?? null,
        targetAudience ?? null,
        competitors  ?? null,
        isPublic != null ? (isPublic ? 1 : 0) : null,
        req.params.id
      );

      const updated = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
      return res.json({ idea: enrichIdea(updated, req.user.id) });
    } catch (err) {
      console.error('[PUT /ideas/:id]', err.message);
      return res.status(500).json({ error: 'Failed to update idea' });
    }
  }
);

/* ── DELETE /ideas/:id ────────────────────────────────────────────── */
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const idea = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
    if (!idea) return res.status(404).json({ error: 'Idea not found' });
    if (idea.author_id !== req.user.id) return res.status(403).json({ error: 'Not your idea' });

    db.prepare('DELETE FROM ideas WHERE id = ?').run(req.params.id);
    return res.json({ message: 'Idea deleted' });
  } catch (err) {
    console.error('[DELETE /ideas/:id]', err.message);
    return res.status(500).json({ error: 'Failed to delete idea' });
  }
});

/* ── POST /ideas/:id/vote ─────────────────────────────────────────── */
router.post('/:id/vote', requireAuth, (req, res) => {
  try {
    const idea = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
    if (!idea) return res.status(404).json({ error: 'Idea not found' });

    const existing = db.prepare('SELECT id FROM votes WHERE user_id=? AND idea_id=?')
                       .get(req.user.id, req.params.id);

    if (existing) {
      // Toggle off (unvote)
      db.prepare('DELETE FROM votes WHERE user_id=? AND idea_id=?').run(req.user.id, req.params.id);
      db.prepare("UPDATE ideas SET votes = MAX(0, votes-1), updated_at=datetime('now') WHERE id=?")
        .run(req.params.id);

      const updated = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
      return res.json({ voted: false, votes: updated.votes });
    } else {
      // Vote
      db.prepare('INSERT INTO votes (user_id, idea_id) VALUES (?, ?)').run(req.user.id, req.params.id);
      db.prepare("UPDATE ideas SET votes = votes+1, updated_at=datetime('now') WHERE id=?")
        .run(req.params.id);

      // Update vote trend (append today's cumulative)
      let trend = [];
      try { trend = JSON.parse(idea.vote_trend); } catch { trend = new Array(30).fill(0); }
      trend.push((trend[trend.length - 1] || 0) + 1);
      if (trend.length > 30) trend = trend.slice(-30);
      db.prepare("UPDATE ideas SET vote_trend=? WHERE id=?").run(JSON.stringify(trend), req.params.id);

      // Recalculate scores
      const voteCount    = db.prepare('SELECT COUNT(*) as c FROM votes WHERE idea_id=?').get(req.params.id).c;
      const commentCount = db.prepare('SELECT COUNT(*) as c FROM comments WHERE idea_id=?').get(req.params.id).c;
      const scores       = computeScores(voteCount, commentCount);
      db.prepare(`
        UPDATE ideas SET score=?, ai_score=?, sentiment_score=?, community_score=?, score_label=? WHERE id=?
      `).run(scores.score, scores.aiScore, scores.sentimentScore, scores.communityScore, scores.scoreLabel, req.params.id);

      // Notify idea owner (not the voter themselves)
      if (idea.author_id !== req.user.id) {
        db.prepare(`INSERT INTO notifications (user_id, text, time) VALUES (?, ?, ?)`)
          .run(idea.author_id, `${req.user.name} voted on your idea "${idea.title}"`, 'just now');
      }

      const updated = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id);
      return res.json({ voted: true, votes: updated.votes });
    }
  } catch (err) {
    console.error('[POST /vote]', err.message);
    return res.status(500).json({ error: 'Failed to vote' });
  }
});

/* ── GET /ideas/:id/votes ─────────────────────────────────────────── */
router.get('/:id/votes', optionalAuth, (req, res) => {
  try {
    const idea = db.prepare('SELECT votes FROM ideas WHERE id = ?').get(req.params.id);
    if (!idea) return res.status(404).json({ error: 'Idea not found' });
    const voted = req.user
      ? !!db.prepare('SELECT 1 FROM votes WHERE user_id=? AND idea_id=?').get(req.user.id, req.params.id)
      : false;
    return res.json({ votes: idea.votes, voted });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch votes' });
  }
});

module.exports = router;
