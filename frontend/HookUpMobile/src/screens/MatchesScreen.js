import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  TouchableOpacity, ActivityIndicator, Image,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getMyMatches } from '../api/discover';
import { getRecentlyEnded } from '../api/safety';
import SafetyModal from '../components/SafetyModal';

const CARD_COLORS = ['#FF6B6B','#FF8E53','#56CCF2','#6FCF97','#BB6BD9'];

const MatchesScreen = ({ navigation }) => {
  const [matches, setMatches]             = useState([]);
  const [recentlyEnded, setRecentlyEnded] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [reportTarget, setReportTarget]   = useState(null);

  // Refresh active and recently ended matches every time screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchAll();
    }, [])
  );

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [activeRes, endedRes] = await Promise.all([
        getMyMatches(),
        getRecentlyEnded(),
      ]);
      setMatches(activeRes.data.matches || []);
      setRecentlyEnded(endedRes.data.matches || []);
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

  const renderRecentlyEndedSection = () => {
    if (recentlyEnded.length === 0) return null;
    return (
      <View style={styles.endedSection}>
        <Text style={styles.endedHeader}>Recently ended</Text>
        <Text style={styles.endedSubheader}>
          Available for 30 days to report safety concerns
        </Text>
        {recentlyEnded.map((item, idx) => {
          const bg = CARD_COLORS[idx % CARD_COLORS.length];
          const photo = item.user?.photos?.[0];
          const endedDate = item.endedAt
            ? new Date(item.endedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })
            : '';

          return (
            <View key={String(item.matchId)} style={styles.endedCard}>
              {photo ? (
                <Image source={{ uri: photo }} style={styles.endedAvatarImage} />
              ) : (
                <View style={[styles.endedAvatar, { backgroundColor: bg }]}>
                  <Text style={styles.endedAvatarText}>
                    {item.user?.name?.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={styles.matchInfo}>
                <Text style={styles.endedName}>{item.user?.name}</Text>
                <Text style={styles.endedMeta}>Ended {endedDate}</Text>
              </View>
              {item.alreadyReported ? (
                <View style={styles.reportedBadge}>
                  <Text style={styles.reportedBadgeText}>Reported ✓</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.reportBtn}
                  onPress={() => setReportTarget(item)}
                >
                  <Text style={styles.reportBtnText}>🚩 Report</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>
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

      {matches.length === 0 && recentlyEnded.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>💔</Text>
          <Text style={styles.emptyTitle}>No matches yet</Text>
          <Text style={styles.emptySub}>Keep swiping — your match is out there!</Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(item) => String(item.matchId)}
          renderItem={renderMatch}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.noActiveBox}>
              <Text style={styles.noActiveText}>No active matches right now</Text>
            </View>
          }
          ListFooterComponent={renderRecentlyEndedSection}
        />
      )}

      <SafetyModal
        visible={!!reportTarget}
        onClose={() => setReportTarget(null)}
        targetUser={reportTarget?.user}
        matchId={reportTarget?.matchId}
        reportOnly
        onReported={() => fetchAll()}
      />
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
  list:        { padding: 16, paddingBottom: 32 },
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
  noActiveBox:  { paddingVertical: 24, alignItems: 'center' },
  noActiveText: { fontSize: 14, color: '#aaa' },

  endedSection:    { marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  endedHeader:     { fontSize: 16, fontWeight: '800', color: '#555' },
  endedSubheader:  { fontSize: 12, color: '#aaa', marginTop: 2, marginBottom: 12 },
  endedCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FAFAFA', borderRadius: 14, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: '#f0f0f0',
  },
  endedAvatar:      { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center', opacity: 0.75 },
  endedAvatarImage: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#eee', opacity: 0.75 },
  endedAvatarText:  { fontSize: 16, fontWeight: '800', color: '#fff' },
  endedName:        { fontSize: 15, fontWeight: '700', color: '#444' },
  endedMeta:        { fontSize: 12, color: '#aaa', marginTop: 2 },
  reportBtn: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16,
    backgroundColor: '#FFF0F2', borderWidth: 1, borderColor: '#FFD6DC',
  },
  reportBtnText:    { fontSize: 12, fontWeight: '700', color: '#E74C3C' },
  reportedBadge:    { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: '#EFEFEF' },
  reportedBadgeText:{ fontSize: 12, fontWeight: '600', color: '#888' },
});

export default MatchesScreen;
