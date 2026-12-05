const mongoose = require('mongoose');

const MatchSchema = new mongoose.Schema({
  users: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  ],
}, { timestamps: true });

// Quick lookup: find matches for a given user
MatchSchema.index({ users: 1 });

module.exports = mongoose.model('Match', MatchSchema);
