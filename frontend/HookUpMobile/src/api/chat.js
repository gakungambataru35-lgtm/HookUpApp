import api from './client';

// GET /api/chat/:matchId?limit=50&before=<oldestMessageId>
export const getChatHistory = (matchId, { before, limit = 50 } = {}) => {
  const params = { limit };
  if (before) params.before = before;
  return api.get(`/chat/${matchId}`, { params });
};
