const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Match = require('../models/Match');
const Message = require('../models/Message');
const Block = require('../models/Block');
const Report = require('../models/Report');
const { REPORT_REASONS } = require('../models/Report');
const { deleteMatchAndMessages } = require('../utils/safety');

// ── UNMATCH ──────────────────────────────────────────
// POST /api/safety/unmatch
// body: { matchId } (or { userId })
router.post('/unmatch', auth, async (req, res) => {
  try {
    const myId = req.user._id;
    const { matchId, userId } = req.body;

    let match = null;
    if (matchId) {
      if (!mongoose.Types.ObjectId.isValid(matchId)) {
        return res.status(400).json({ message: 'Invalid matchId' });
      }
      match = await Match.findOne({ _id: matchId, users: myId });
    } else if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ message: 'Invalid userId' });
      }
      match = await Match.findOne({ users: { $all: [myId, userId] } });
    } else {
      return res.status(400).json({ message: 'matchId or userId is required' });
    }

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const removedMatchId = await deleteMatchAndMessages(match, req.app.get('io'), 'unmatched');

    res.status(200).json({
      message: 'Unmatched successfully',
      matchId: removedMatchId,
    });
  } catch (err) {
    console.error('Unmatch error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── BLOCK USER ───────────────────────────────────────
// POST /api/safety/block
// body: { targetUserId }
router.post('/block', auth, async (req, res) => {
  try {
    const myId = req.user._id;
    const { targetUserId } = req.body;

    if (!targetUserId || !mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({ message: 'Valid targetUserId is required' });
    }
    if (String(targetUserId) === String(myId)) {
      return res.status(400).json({ message: 'Cannot block yourself' });
    }

    const targetExists = await User.exists({ _id: targetUserId });
    if (!targetExists) {
      return res.status(404).json({ message: 'User not found' });
    }

    await Block.findOneAndUpdate(
      { blocker: myId, blocked: targetUserId },
      { blocker: myId, blocked: targetUserId },
      { upsert: true, returnDocument: 'after' }
    );

    // End any existing match and delete its messages
    const existingMatch = await Match.findOne({ users: { $all: [myId, targetUserId] } });
    const endedMatchId = await deleteMatchAndMessages(
      existingMatch,
      req.app.get('io'),
      'blocked'
    );

    res.status(200).json({
      message: 'User blocked successfully',
      blockedUserId: targetUserId,
      endedMatchId,
    });
  } catch (err) {
    console.error('Block error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── REPORT USER ──────────────────────────────────────
// POST /api/safety/report
// body: { reportedUserId, reason, details, matchId }
router.post('/report', auth, async (req, res) => {
  try {
    const myId = req.user._id;
    const { reportedUserId, reason, details = '', matchId } = req.body;

    if (!reportedUserId || !mongoose.Types.ObjectId.isValid(reportedUserId)) {
      return res.status(400).json({ message: 'Valid reportedUserId is required' });
    }
    if (String(reportedUserId) === String(myId)) {
      return res.status(400).json({ message: 'Cannot report yourself' });
    }
    if (!reason || !REPORT_REASONS.includes(reason)) {
      return res.status(400).json({
        message: `reason must be one of: ${REPORT_REASONS.join(', ')}`,
      });
    }

    const targetExists = await User.exists({ _id: reportedUserId });
    if (!targetExists) {
      return res.status(404).json({ message: 'Reported user not found' });
    }

    // Locate any match between reporter and reported user so we can snapshot recent chat messages
    let match = null;
    if (matchId && mongoose.Types.ObjectId.isValid(matchId)) {
      match = await Match.findOne({
        _id: matchId,
        users: { $all: [myId, reportedUserId] },
      });
    }
    if (!match) {
      match = await Match.findOne({ users: { $all: [myId, reportedUserId] } });
    }

    let recentMessages = [];
    if (match) {
      const msgs = await Message.find({ matchId: match._id })
        .sort({ _id: -1 })
        .limit(50)
        .populate('sender', 'name');

      recentMessages = msgs.reverse().map((m) => ({
        sender: m.sender?._id || m.sender,
        senderName: m.sender?.name || '',
        content: m.content,
        createdAt: m.createdAt,
      }));
    }

    const report = await Report.create({
      reporter: myId,
      reported: reportedUserId,
      reason,
      details: typeof details === 'string' ? details.trim().slice(0, 1000) : '',
      matchId: match?._id || null,
      recentMessages,
    });

    res.status(201).json({
      message: 'Report submitted successfully',
      report: {
        _id: report._id,
        reporter: report.reporter,
        reported: report.reported,
        reason: report.reason,
        details: report.details,
        recentMessagesCount: report.recentMessages.length,
        createdAt: report.createdAt,
      },
    });
  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
