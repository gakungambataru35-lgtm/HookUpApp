const express = require('express');
const mongoose = require('mongoose');
const router  = express.Router();
const auth    = require('../middleware/auth');
const Match   = require('../models/Match');
const Message = require('../models/Message');
const { verifyAuthorizedMatch } = require('../utils/safety');

// ── GET chat history for a match (newest 50 by default, older via ?before=<msgId>) ──
// GET /api/chat/:matchId?limit=50&before=<messageId>
router.get('/:matchId', auth, async (req, res) => {
  try {
    const { matchId } = req.params;
    const { before }  = req.query;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);

    if (!mongoose.Types.ObjectId.isValid(matchId)) {
      return res.status(400).json({ message: 'Invalid matchId' });
    }

    // Verify requesting user is part of this match and neither user is blocked
    const match = await verifyAuthorizedMatch(matchId, req.user._id);
    if (!match) {
      return res.status(403).json({ message: 'Not authorised to view this chat' });
    }

    const query = { matchId };
    let skip = 0;

    if (before) {
      if (!mongoose.Types.ObjectId.isValid(before)) {
        return res.status(400).json({ message: 'Invalid before cursor' });
      }
      query._id = { $lt: before };
    } else if (req.query.page) {
      skip = (page - 1) * limit;
    }

    // Query newest first, fetch limit + 1 to detect if older messages exist
    const rows = await Message.find(query)
      .sort({ _id: -1 })
      .skip(skip)
      .limit(limit + 1)
      .populate('sender', 'name');

    const hasMore = rows.length > limit;
    const messages = rows.slice(0, limit).reverse(); // Return chronological order (oldest -> newest)

    res.status(200).json({ messages, hasMore });
  } catch (err) {
    console.error('Get chat history error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
