const mongoose = require('mongoose');

const SwipeSchema = new mongoose.Schema({
  swiper: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  swiped: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  direction: {
    type: String,
    enum: ['left', 'right'],
    required: true,
  },
}, { timestamps: true });

// Prevent a user from swiping the same person twice
SwipeSchema.index({ swiper: 1, swiped: 1 }, { unique: true });

module.exports = mongoose.model('Swipe', SwipeSchema);
