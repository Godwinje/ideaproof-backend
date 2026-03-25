/**
 * routes/notifications.js
 *
 * GET   /api/notifications         — list current user's notifications
 * PATCH /api/notifications/read    — mark all as read
 * PATCH /api/notifications/:id     — mark one as read
 * DELETE /api/notifications/:id    — delete one notification
 */

const express = require('express');
const db      = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  try {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(req.user.id);
    return res.json({
      notifications: rows.map(n => ({
        id:   n.id,
        text: n.text,
        time: n.time,
        read: !!n.is_read,
      })),
      unread: rows.filter(n => !n.is_read).length,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

router.patch('/read', requireAuth, (req, res) => {
  try {
    db.prepare("UPDATE notifications SET is_read=1 WHERE user_id=?").run(req.user.id);
    return res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to mark notifications read' });
  }
});

router.patch('/:id', requireAuth, (req, res) => {
  try {
    db.prepare("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?")
      .run(req.params.id, req.user.id);
    return res.json({ message: 'Notification marked as read' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notification' });
  }
});

router.delete('/:id', requireAuth, (req, res) => {
  try {
    db.prepare('DELETE FROM notifications WHERE id=? AND user_id=?')
      .run(req.params.id, req.user.id);
    return res.json({ message: 'Notification deleted' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete notification' });
  }
});

module.exports = router;
