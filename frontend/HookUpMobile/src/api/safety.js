import api from './client';

export const getRecentlyEnded = () =>
  api.get('/safety/recently-ended');

export const unmatchUser = (matchId) =>
  api.post('/safety/unmatch', { matchId });

export const blockUser = (targetUserId) =>
  api.post('/safety/block', { targetUserId });

export const reportUser = ({ reportedUserId, reason, details, matchId }) =>
  api.post('/safety/report', { reportedUserId, reason, details, matchId });
