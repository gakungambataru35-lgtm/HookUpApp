import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';

const HomeScreen = () => {
  const { user, logout } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>🔥</Text>
      <Text style={styles.welcome}>Welcome, {user?.name}!</Text>
      <Text style={styles.sub}>Your matches will appear here soon...</Text>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emoji: {
    fontSize: 72,
    marginBottom: 16,
  },
  welcome: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FF4458',
    marginBottom: 8,
  },
  sub: {
    fontSize: 15,
    color: '#888',
    textAlign: 'center',
    marginBottom: 48,
  },
  logoutBtn: {
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FF4458',
  },
  logoutText: {
    color: '#FF4458',
    fontWeight: '700',
    fontSize: 15,
  },
});

export default HomeScreen;
