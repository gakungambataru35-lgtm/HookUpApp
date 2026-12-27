import { Platform } from 'react-native';

const DEFAULT_URL = Platform.OS === 'android'
  ? 'http://10.0.2.2:5000'
  : 'http://localhost:5000';

// Set EXPO_PUBLIC_API_URL in frontend/HookUpMobile/.env (no trailing slash).
// Example for physical device via Expo Go: EXPO_PUBLIC_API_URL=http://192.168.x.x:5000
export const SERVER_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_URL).replace(/\/+$/, '');
export const API_URL = `${SERVER_URL}/api`;
