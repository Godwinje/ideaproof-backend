/**
 * routes/billing.js
 *
 * GET   /api/billing/plan         — get current plan
 * POST  /api/billing/upgrade      — upgrade to pro (mock — no real payment)
 * POST  /api/billing/downgrade    — downgrade to free
 *
 * In production, replace the upgrade route body with a Stripe checkout session.
 */

const express = require('express');
const db      = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const PLANS = {
  free: {
    name:       'Free',
    price:      0,
    maxIdeas:   3,
    features:   ['3 ideas maximum', 'Basic analytics', 'Community voting', '48hr validation'],
  },
  pro: {
    name:       'Pro',
    price:      29,
    maxIdeas:   null,
    features:   ['Unlimited ideas', 'Advanced analytics', 'PDF export', 'Priority review', 'API access', 'Team collaboration'],
  },
};

router.get('/plan', requireAuth, (req, res) => {
  const plan = req.user.plan || 'free';
  return res.json({ plan, details: PLANS[plan] });
});

router.post('/upgrade', requireAuth, (req, res) => {
  try {
    if (req.user.plan === 'pro') {
      return res.status(400).json({ error: 'Already on Pro plan' });
    }
    // Mock: in production integrate Stripe here
    db.prepare("UPDATE users SET plan='pro', updated_at=datetime('now') WHERE id=?").run(req.user.id);
    const updated = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    db.prepare(`INSERT INTO notifications (user_id, text, time) VALUES (?, ?, ?)`)
      .run(req.user.id, '🎉 Welcome to IdeaProof Pro! All features are now unlocked.', 'just now');
    return res.json({ message: 'Upgraded to Pro', plan: 'pro', user: { id: updated.id, plan: updated.plan } });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to upgrade plan' });
  }
});

router.post('/downgrade', requireAuth, (req, res) => {
  try {
    if (req.user.plan === 'free') {
      return res.status(400).json({ error: 'Already on Free plan' });
    }
    db.prepare("UPDATE users SET plan='free', updated_at=datetime('now') WHERE id=?").run(req.user.id);
    return res.json({ message: 'Downgraded to Free', plan: 'free' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to downgrade plan' });
  }
});

module.exports = router;
