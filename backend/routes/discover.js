const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Swipe = require('../models/Swipe');
const Match = require('../models/Match');

// Haversine formula to calculate km distance between [lng, lat] points
function calculateDistanceKm(coords1, coords2) {
  if (!coords1 || !coords2) return null;
  const [lon1, lat1] = coords1;
  const [lon2, lat2] = coords2;
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  if (lat1 === 0 && lon1 === 0) return null;
  if (lat2 === 0 && lon2 === 0) return null;

  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// ── GET potential matches ────────────────────────────
// GET /api/discover/users?lng=...&lat=...&maxDistance=100
router.get('/users', auth, async (req, res) => {
  try {
    const myId = req.user._id;
    const { lng, lat } = req.query;

    // Find all users this person has already swiped
    const alreadySwiped = await Swipe.find({ swiper: myId }).select('swiped');
    const swipedIds = alreadySwiped.map((s) => s.swiped);

    // Fetch unswiped users
    const users = await User.find({
      _id: { $ne: myId, $nin: swipedIds },
    })
      .select('-password -email')
      .lean();

    // Determine current user coordinates (from query or user record)
    const myCoords = (lng && lat)
      ? [parseFloat(lng), parseFloat(lat)]
      : req.user.location?.coordinates;

    // Attach distanceKm to each user
    let results = users.map((u) => {
      const distanceKm = calculateDistanceKm(myCoords, u.location?.coordinates);
      return { ...u, distanceKm };
    });

    // Sort by distance if location is available
    if (myCoords && (myCoords[0] !== 0 || myCoords[1] !== 0)) {
      results.sort((a, b) => {
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    res.status(200).json({ users: results.slice(0, 25) });
  } catch (err) {
    console.error('Discover users error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── SWIPE ────────────────────────────────────────────
// POST /api/discover/swipe
// body: { swipedId, direction: 'left' | 'right' }
router.post('/swipe', auth, async (req, res) => {
  try {
    const { swipedId, direction } = req.body;
    const myId = req.user._id;

    if (!swipedId || !direction) {
      return res.status(400).json({ message: 'swipedId and direction are required' });
    }
    if (!['left', 'right'].includes(direction)) {
      return res.status(400).json({ message: 'direction must be "left" or "right"' });
    }

    // Record the swipe (upsert in case of retry)
    await Swipe.findOneAndUpdate(
      { swiper: myId, swiped: swipedId },
      { direction },
      { upsert: true, returnDocument: 'after' }
    );

    // Check for mutual like (match!)
    let isMatch = false;
    let match = null;

    if (direction === 'right') {
      const theyLikedMe = await Swipe.findOne({
        swiper: swipedId,
        swiped: myId,
        direction: 'right',
      });

      if (theyLikedMe) {
        // Create match (avoid duplicates)
        const existingMatch = await Match.findOne({ users: { $all: [myId, swipedId] } });
        if (!existingMatch) {
          match = await Match.create({ users: [myId, swipedId] });
        } else {
          match = existingMatch;
        }
        isMatch = true;
      }
    }

    res.status(200).json({
      message: direction === 'right' ? 'Liked!' : 'Passed',
      isMatch,
      match,
    });
  } catch (err) {
    console.error('Swipe error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET my matches ───────────────────────────────────
// GET /api/discover/matches
router.get('/matches', auth, async (req, res) => {
  try {
    const myId = req.user._id;

    const matches = await Match.find({ users: myId })
      .populate({
        path: 'users',
        select: '-password -email',
        match: { _id: { $ne: myId } }, // return the OTHER user's info
      })
      .sort({ createdAt: -1 });

    // Flatten: return array of matched user objects with match date
    const result = matches.map((m) => ({
      matchId: m._id,
      matchedAt: m.createdAt,
      user: m.users[0], // after populate + filter, only the other user remains
    }));

    res.status(200).json({ matches: result });
  } catch (err) {
    console.error('Get matches error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
