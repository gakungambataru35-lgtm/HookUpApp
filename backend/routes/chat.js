const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const Match   = require('../models/Match');
const Message = require('../models/Message');

// ── GET chat history for a match ─────────────────────
// GET /api/chat/:matchId?page=1&limit=50
router.get('/:matchId', auth, async (req, res) => {
  try {
    const { matchId } = req.params;
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 50;

    // Verify requesting user is part of this match
    const match = await Match.findOne({ _id: matchId, users: req.user._id });
    if (!match) {
      return res.status(403).json({ message: 'Not authorised to view this chat' });
    }

    const messages = await Message.find({ matchId })
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('sender', 'name');

    res.status(200).json({ messages });
  } catch (err) {
    console.error('Get chat history error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
