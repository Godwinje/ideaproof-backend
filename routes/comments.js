/**
 * routes/comments.js
 *
 * GET    /api/ideas/:ideaId/comments       — list comments for an idea
 * POST   /api/ideas/:ideaId/comments       — add comment (auth required)
 * DELETE /api/ideas/:ideaId/comments/:id   — delete comment (owner or idea owner)
 * POST   /api/comments/:id/upvote          — toggle upvote on a comment
 */

const express  = require('express');
const { body } = require('express-validator');
const db       = require('../db/database');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router({ mergeParams: true }); // gets ideaId from parent

const BORDER_COLORS = ['border-[#534AB7]', 'border-[#00B341]', 'border-[#E8A117]'];

const enrichComment = (row, userId = null) => {
  const author  = db.prepare('SELECT name, initials FROM users WHERE id = ?').get(row.author_id);
  const upvoted = userId
    ? !!db.prepare('SELECT 1 FROM comment_upvotes WHERE user_id=? AND comment_id=?').get(userId, row.id)
    : false;

  const createdAt = new Date(row.created_at);
  const diffMs    = Date.now() - createdAt.getTime();
  const diffDays  = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return {
    id:          row.id,
    ideaId:      row.idea_id,
    author:      author ? `${author.name.split(' ')[0]} ${author.name.split(' ').slice(-1)[0][0]}.` : 'Anonymous',
    initials:    author?.initials || 'AN',
    authorId:    row.author_id,
    daysAgo:     diffDays,
    text:        row.text,
    upvotes:     row.upvotes,
    upvoted,
    borderColor: row.border_color,
    createdAt:   row.created_at,
  };
};

/* ── GET /ideas/:ideaId/comments ──────────────────────────────────── */
router.get('/', optionalAuth, (req, res) => {
  try {
    const { ideaId } = req.params;
    const idea = db.prepare('SELECT id FROM ideas WHERE id = ?').get(ideaId);
    if (!idea) return res.status(404).json({ error: 'Idea not found' });

    const rows = db.prepare('SELECT * FROM comments WHERE idea_id = ? ORDER BY upvotes DESC, created_at DESC')
                   .all(ideaId);
    return res.json({ comments: rows.map(r => enrichComment(r, req.user?.id)) });
  } catch (err) {
    console.error('[GET /comments]', err.message);
    return res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

/* ── POST /ideas/:ideaId/comments ─────────────────────────────────── */
router.post(
  '/',
  requireAuth,
  [body('text').trim().notEmpty().isLength({ max: 1000 }).withMessage('Comment is required (max 1000 chars)')],
  validate,
  (req, res) => {
    try {
      const { ideaId } = req.params;
      const { text }   = req.body;

      const idea = db.prepare('SELECT * FROM ideas WHERE id = ?').get(ideaId);
      if (!idea) return res.status(404).json({ error: 'Idea not found' });

      // Rotate border colour for visual variety
      const colorIndex  = db.prepare('SELECT COUNT(*) as c FROM comments WHERE idea_id=?').get(ideaId).c;
      const borderColor = BORDER_COLORS[colorIndex % BORDER_COLORS.length];

      const result  = db.prepare(`
        INSERT INTO comments (idea_id, author_id, text, border_color) VALUES (?, ?, ?, ?)
      `).run(ideaId, req.user.id, text, borderColor);

      const comment = db.prepare('SELECT * FROM comments WHERE rowid = ?').get(result.lastInsertRowid);

      // Notify idea owner
      if (idea.author_id !== req.user.id) {
        const preview = text.length > 40 ? text.slice(0, 40) + '…' : text;
        db.prepare(`INSERT INTO notifications (user_id, text, time) VALUES (?, ?, ?)`)
          .run(idea.author_id, `${req.user.name} commented: "${preview}"`, 'just now');
      }

      return res.status(201).json({ comment: enrichComment(comment, req.user.id) });
    } catch (err) {
      console.error('[POST /comments]', err.message);
      return res.status(500).json({ error: 'Failed to post comment' });
    }
  }
);

/* ── DELETE /ideas/:ideaId/comments/:id ───────────────────────────── */
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const comment = db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    const idea = db.prepare('SELECT author_id FROM ideas WHERE id = ?').get(comment.idea_id);
    if (comment.author_id !== req.user.id && idea?.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorised to delete this comment' });
    }

    db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
    return res.json({ message: 'Comment deleted' });
  } catch (err) {
    console.error('[DELETE /comments/:id]', err.message);
    return res.status(500).json({ error: 'Failed to delete comment' });
  }
});

/* ── POST /comments/:id/upvote ────────────────────────────────────── */
router.post('/:id/upvote', requireAuth, (req, res) => {
  try {
    const comment = db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    const existing = db.prepare('SELECT 1 FROM comment_upvotes WHERE user_id=? AND comment_id=?')
                       .get(req.user.id, req.params.id);

    if (existing) {
      db.prepare('DELETE FROM comment_upvotes WHERE user_id=? AND comment_id=?').run(req.user.id, req.params.id);
      db.prepare('UPDATE comments SET upvotes = MAX(0, upvotes-1) WHERE id=?').run(req.params.id);
    } else {
      db.prepare('INSERT INTO comment_upvotes (user_id, comment_id) VALUES (?, ?)').run(req.user.id, req.params.id);
      db.prepare('UPDATE comments SET upvotes = upvotes+1 WHERE id=?').run(req.params.id);
    }

    const updated = db.prepare('SELECT upvotes FROM comments WHERE id=?').get(req.params.id);
    return res.json({ upvoted: !existing, upvotes: updated.upvotes });
  } catch (err) {
    console.error('[POST /upvote]', err.message);
    return res.status(500).json({ error: 'Failed to upvote comment' });
  }
});

module.exports = router;
