const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const auth = require('../middleware/auth');
const User = require('../models/User');
const { isBlockedBetween } = require('../utils/safety');

// Configure Multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `photo-${req.user._id}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter,
});

// ── GET own profile ─────────────────────────────────
// GET /api/profile
router.get('/', auth, async (req, res) => {
  try {
    res.status(200).json({ user: req.user });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── UPDATE own profile ───────────────────────────────
// PUT /api/profile
router.put('/', auth, async (req, res) => {
  try {
    const { bio, interests, photos, age, gender, location } = req.body;

    // Build update object — only include fields that were sent
    const updates = {};
    if (bio        !== undefined) updates.bio       = bio;
    if (interests  !== undefined) updates.interests = interests;
    if (photos     !== undefined) updates.photos    = photos;
    if (age        !== undefined) {
      const parsedAge = Number(age);
      if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 100) {
        return res.status(400).json({ message: 'Age must be a whole number between 18 and 100' });
      }
      updates.age = parsedAge;
    }
    if (gender     !== undefined) updates.gender    = gender;
    if (location   !== undefined) updates.location  = location;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    ).select('-password');

    res.status(200).json({ message: 'Profile updated', user });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET another user's public profile ───────────────
// GET /api/profile/:id
router.get('/:id', auth, async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    if (await isBlockedBetween(req.user._id, req.params.id)) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = await User.findById(req.params.id)
      .select('-password -email -location'); // hide private fields and coordinates

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({ user });
  } catch (err) {
    console.error('Get user profile error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── UPLOAD profile photo ─────────────────────────────
// POST /api/profile/upload-photo
router.post('/upload-photo', auth, upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No photo uploaded' });
    }

    // Construct full URL relative to server
    const photoUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    // Add to user's photos array
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $push: { photos: photoUrl } },
      { returnDocument: 'after' }
    ).select('-password');

    res.status(200).json({
      message: 'Photo uploaded successfully',
      photoUrl,
      user,
    });
  } catch (err) {
    console.error('Upload photo error:', err);
    res.status(500).json({ message: 'Server error during photo upload' });
  }
});

// ── DELETE profile photo ─────────────────────────────
// DELETE /api/profile/photo
router.delete('/photo', auth, async (req, res) => {
  try {
    const photoUrl = req.body?.photoUrl || req.query?.photoUrl;
    if (!photoUrl) {
      return res.status(400).json({ message: 'photoUrl is required' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { photos: photoUrl } },
      { returnDocument: 'after' }
    ).select('-password');

    // Clean up local uploaded file if it belongs to /uploads/
    const uploadsMarker = '/uploads/';
    const idx = photoUrl.indexOf(uploadsMarker);
    if (idx !== -1) {
      const filename = path.basename(photoUrl.slice(idx + uploadsMarker.length));
      if (filename && filename.startsWith(`photo-${req.user._id}-`)) {
        const filePath = path.join(__dirname, '../uploads', filename);
        fs.promises.unlink(filePath).catch(() => {});
      }
    }

    res.status(200).json({
      message: 'Photo removed',
      user,
    });
  } catch (err) {
    console.error('Delete photo error:', err);
    res.status(500).json({ message: 'Server error removing photo' });
  }
});

module.exports = router;
