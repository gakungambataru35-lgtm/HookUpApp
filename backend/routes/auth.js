const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');

// Helper: format public user payload consistently across auth routes
const formatUserPayload = (user) => ({
  _id: user._id,
  id: user._id,
  name: user.name,
  email: user.email,
  age: user.age,
  gender: user.gender,
  bio: user.bio,
  photos: user.photos,
  interests: user.interests,
});

// Helper: sign a JWT for a user
const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });

// ============ REGISTER ============
// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, age, gender } = req.body;

    // Basic validation
    if (!name || !email || !password || age === undefined || age === null || String(age).trim() === '') {
      return res.status(400).json({ message: 'Name, email, password, and age are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const parsedAge = Number(age);
    if (!Number.isInteger(parsedAge)) {
      return res.status(400).json({ message: 'Age must be a valid whole number' });
    }
    if (parsedAge < 18) {
      return res.status(400).json({ message: 'You must be at least 18 years old' });
    }
    if (parsedAge > 100) {
      return res.status(400).json({ message: 'Age must be 100 or under' });
    }

    // Check duplicate email
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    // Create user (password hashed by pre-save hook in model)
    const user = new User({ name, email, password, age: parsedAge, gender });
    await user.save();

    const token = signToken(user._id);

    res.status(201).json({
      message: 'Account created successfully',
      token,
      user: formatUserPayload(user),
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// ============ LOGIN ============
// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Find user (include password for comparison)
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Compare password using model method
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user._id);

    res.status(200).json({
      message: 'Login successful',
      token,
      user: formatUserPayload(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// ============ GET CURRENT USER (Protected) ============
// GET /api/auth/me
router.get('/me', auth, async (req, res) => {
  try {
    // req.user is already set by auth middleware (no password)
    res.status(200).json({ user: req.user });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
