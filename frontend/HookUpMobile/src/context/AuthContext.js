import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loginUser, registerUser, getMe } from '../api/auth';

const AuthContext = createContext(null);

const normalizeUser = (u) => {
  if (!u) return null;
  const uid = u._id || u.id;
  return { ...u, _id: uid, id: uid };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(null);
  const [token, setToken]     = useState(null);
  const [loading, setLoading] = useState(true); // true while restoring session

  // ── Restore session on app launch ──────────────────
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const savedToken = await AsyncStorage.getItem('token');
        if (savedToken) {
          setToken(savedToken);
          const { data } = await getMe();
          setUser(normalizeUser(data.user));
        }
      } catch (err) {
        // Token expired or invalid — clear storage
        await AsyncStorage.removeItem('token');
      } finally {
        setLoading(false);
      }
    };
    restoreSession();
  }, []);

  // ── Register ───────────────────────────────────────
  const register = async (formData) => {
    const { data } = await registerUser(formData);
    await AsyncStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(normalizeUser(data.user));
    return data;
  };

  // ── Login ──────────────────────────────────────────
  const login = async (email, password) => {
    const { data } = await loginUser({ email, password });
    await AsyncStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(normalizeUser(data.user));
    return data;
  };

  // ── Update local user state after profile edits ────
  const updateUser = (updatedUser) => {
    setUser((prev) => normalizeUser({ ...(prev || {}), ...(updatedUser || {}) }));
  };

  // ── Logout ─────────────────────────────────────────
  const logout = async () => {
    await AsyncStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, register, login, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
