import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = 'http://10.0.2.2:5000/api';

const api = axios.create({ baseURL: BASE_URL, headers: { 'Content-Type': 'application/json' } });

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const getDiscoverUsers = (lng, lat) =>
  api.get('/discover/users', { params: (lng && lat) ? { lng, lat } : {} });
export const swipeUser        = (data) => api.post('/discover/swipe', data);
export const getMyMatches     = () => api.get('/discover/matches');
