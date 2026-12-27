import api from './client';

export const getDiscoverUsers = ({ lng, lat, maxDistance, gender } = {}) => {
  const params = {};
  if (lng !== undefined && lat !== undefined) {
    params.lng = lng;
    params.lat = lat;
  }
  if (maxDistance) params.maxDistance = maxDistance;
  if (gender && gender !== 'all') params.gender = gender;
  return api.get('/discover/users', { params });
};

export const swipeUser    = (data) => api.post('/discover/swipe', data);
export const getMyMatches = ()     => api.get('/discover/matches');
