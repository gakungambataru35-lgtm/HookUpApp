const mongoose = require('mongoose');

const REPORT_REASONS = [
  'harassment',
  'inappropriate_content',
  'fake_profile',
  'spam',
  'underage',
  'other',
];

const RecentMessageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  senderName: {
    type: String,
    default: '',
  },
  content: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    required: true,
  },
}, { _id: false });

const ReportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  reported: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  reason: {
    type: String,
    enum: REPORT_REASONS,
    required: true,
  },
  details: {
    type: String,
    maxlength: 1000,
    trim: true,
    default: '',
  },
  matchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Match',
    default: null,
  },
  recentMessages: {
    type: [RecentMessageSchema],
    default: [],
  },
}, { timestamps: true });

ReportSchema.index({ reporter: 1, reported: 1, createdAt: -1 });

module.exports = mongoose.model('Report', ReportSchema);
module.exports.REPORT_REASONS = REPORT_REASONS;
