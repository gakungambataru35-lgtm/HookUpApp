import api from './client';

// GET /api/chat/:matchId?page=1&limit=50
export const getChatHistory = (matchId, page = 1) =>
  api.get(`/chat/${matchId}`, { params: { page, limit: 50 } });
