import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  TouchableOpacity, ActivityIndicator, Image,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getMyMatches } from '../api/discover';

const CARD_COLORS = ['#FF6B6B','#FF8E53','#56CCF2','#6FCF97','#BB6BD9'];

const MatchesScreen = ({ navigation }) => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  // Refresh matches every time screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchMatches();
    }, [])
  );

  const fetchMatches = async () => {
    try {
      setLoading(true);
      const { data } = await getMyMatches();
      setMatches(data.matches);
    } catch (err) {
      console.log('Matches error:', err?.response?.data?.message);
    } finally {
      setLoading(false);
    }
  };

  const renderMatch = ({ item, index }) => {
    const bg = CARD_COLORS[index % CARD_COLORS.length];
    const photo = item.user?.photos?.[0];

    return (
      <TouchableOpacity
        style={styles.matchCard}
        onPress={() =>
          navigation.navigate('Chat', {
            matchId:   item.matchId,
            otherUser: item.user,
          })
        }
      >
        {photo ? (
          <Image source={{ uri: photo }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: bg }]}>
            <Text style={styles.avatarText}>
              {item.user?.name?.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.matchInfo}>
          <Text style={styles.matchName}>
            {item.user?.name}{item.user?.age ? `, ${item.user.age}` : ''}
          </Text>
          <Text style={styles.matchSub}>Tap to chat 💬</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#FF4458" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>💞 Matches</Text>
        <Text style={styles.headerSub}>{matches.length} match{matches.length !== 1 ? 'es' : ''}</Text>
      </View>

      {matches.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>💔</Text>
          <Text style={styles.emptyTitle}>No matches yet</Text>
          <Text style={styles.emptySub}>Keep swiping — your match is out there!</Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(item) => item.matchId}
          renderItem={renderMatch}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered:  { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingTop: 56, paddingBottom: 16, paddingHorizontal: 24,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#1a1a1a' },
  headerSub:   { fontSize: 14, color: '#aaa', marginTop: 2 },
  list:        { padding: 16 },
  matchCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, elevation: 2,
  },
  avatar:     { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  avatarImage:{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#eee' },
  avatarText: { fontSize: 22, fontWeight: '800', color: '#fff' },
  matchInfo:  { flex: 1, marginLeft: 14 },
  matchName:  { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  matchSub:   { fontSize: 13, color: '#aaa', marginTop: 2 },
  arrow:      { fontSize: 24, color: '#ccc' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyEmoji: { fontSize: 64, marginBottom: 16 },
  emptyTitle: { fontSize: 22, fontWeight: '800', color: '#333', marginBottom: 8 },
  emptySub:   { fontSize: 14, color: '#aaa', textAlign: 'center' },
});

export default MatchesScreen;
