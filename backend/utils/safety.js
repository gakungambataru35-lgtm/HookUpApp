const mongoose = require('mongoose');
const Block = require('../models/Block');
const Match = require('../models/Match');

/**
 * Returns all user IDs that have a block relationship with `userId`
 * (either blocked by `userId` or who blocked `userId`).
 */
async function getBlockedUserIds(userId) {
  const blocks = await Block.find({
    $or: [{ blocker: userId }, { blocked: userId }],
  }).select('blocker blocked');

  const ids = new Set();
  const me = String(userId);
  for (const b of blocks) {
    if (String(b.blocker) !== me) ids.add(String(b.blocker));
    if (String(b.blocked) !== me) ids.add(String(b.blocked));
  }
  return Array.from(ids).map((id) => new mongoose.Types.ObjectId(id));
}

/**
 * Returns true if either user has blocked the other.
 */
async function isBlockedBetween(userAId, userBId) {
  if (!userAId || !userBId) return false;
  const exists = await Block.exists({
    $or: [
      { blocker: userAId, blocked: userBId },
      { blocker: userBId, blocked: userAId },
    ],
  });
  return Boolean(exists);
}

/**
 * Verifies `matchId` is valid, `userId` belongs to the match,
 * the match has not ended, and neither member has blocked the other.
 */
async function verifyAuthorizedMatch(matchId, userId) {
  if (!mongoose.Types.ObjectId.isValid(matchId)) return null;
  const match = await Match.findOne({
    _id: matchId,
    users: userId,
    status: { $ne: 'ended' },
  });
  if (!match) return null;

  const otherUserId = match.users.find((id) => String(id) !== String(userId));
  if (otherUserId && await isBlockedBetween(userId, otherUserId)) {
    return null;
  }
  return match;
}

/**
 * Marks a match as ended (preserving the match and messages for 30-day safety reporting)
 * and kicks any connected sockets out of its room.
 */
async function endMatch(match, endedByUserId, io, reason) {
  if (!match) return null;
  const matchId = String(match._id);

  match.status = 'ended';
  match.endedBy = endedByUserId;
  match.endedAt = new Date();
  match.endReason = reason;
  await match.save();

  if (io) {
    io.to(matchId).emit('match_ended', { matchId, reason });
    io.in(matchId).socketsLeave(matchId);
  }
  return matchId;
}

module.exports = {
  getBlockedUserIds,
  isBlockedBetween,
  verifyAuthorizedMatch,
  endMatch,
};
