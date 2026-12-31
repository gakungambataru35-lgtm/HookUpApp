const mongoose = require('mongoose');

const MatchSchema = new mongoose.Schema({
  users: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  ],
  status: {
    type: String,
    enum: ['active', 'ended'],
    default: 'active',
  },
  endedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  endedAt: {
    type: Date,
    default: null,
  },
  endReason: {
    type: String,
    enum: ['unmatched', 'blocked', null],
    default: null,
  },
}, { timestamps: true });

// Quick lookup: active matches and 30-day recently ended matches for a user
MatchSchema.index({ users: 1, status: 1, endedAt: -1 });

module.exports = mongoose.model('Match', MatchSchema);
