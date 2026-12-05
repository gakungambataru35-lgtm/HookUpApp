const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  matchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Match',
    required: true,
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  content: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  read: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

// Efficient history queries: by match, ordered by time
MessageSchema.index({ matchId: 1, createdAt: 1 });

module.exports = mongoose.model('Message', MessageSchema);
