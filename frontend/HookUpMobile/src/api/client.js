import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Using machine's Wi-Fi LAN IP for physical device testing via Expo Go.
// For Android emulator, use 'http://10.0.2.2:5000'; for iOS simulator, use 'http://localhost:5000'.
export const SERVER_URL = 'http://192.168.100.10:5000';
export const API_URL = `${SERVER_URL}/api`;

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request automatically
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
