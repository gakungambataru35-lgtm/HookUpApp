import React, { useRef, useState, useEffect } from 'react';
import {
  View, Text, Animated, PanResponder,
  StyleSheet, Dimensions, TouchableOpacity,
  ActivityIndicator, Modal, Image,
} from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { getDiscoverUsers, swipeUser } from '../api/discover';
import { updateProfile } from '../api/profile';
import SafetyModal from '../components/SafetyModal';

const { width: SW, height: SH } = Dimensions.get('window');
const SWIPE_THRESHOLD = SW * 0.25;

// Pastel card colors (cycle through when no photo)
const CARD_COLORS = ['#FF6B6B','#FF8E53','#F7971E','#56CCF2','#6FCF97','#BB6BD9','#F2994A'];

const GENDER_OPTIONS = [
  { label: 'Everyone',   value: 'all' },
  { label: 'Women',      value: 'female' },
  { label: 'Men',        value: 'male' },
  { label: 'Non-binary', value: 'non-binary' },
];

const DISTANCE_OPTIONS = [
  { label: 'Any',    value: null },
  { label: '10 km',  value: 10 },
  { label: '25 km',  value: 25 },
  { label: '50 km',  value: 50 },
  { label: '100 km', value: 100 },
];

const DiscoverScreen = ({ navigation }) => {
  const [profiles, setProfiles]         = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading]           = useState(true);
  const [matchInfo, setMatchInfo]       = useState(null); // { user, matchId }
  const [safetyTarget, setSafetyTarget] = useState(null);

  // Filter state
  const [filterVisible, setFilterVisible] = useState(false);
  const [genderFilter, setGenderFilter]   = useState('all');
  const [maxDistance, setMaxDistance]     = useState(null);

  // Refs to avoid stale closures inside PanResponder
  const profilesRef     = useRef([]);
  const currentIndexRef = useRef(0);
  profilesRef.current     = profiles;
  currentIndexRef.current = currentIndex;

  const position = useRef(new Animated.ValueXY()).current;
  const userCoordsRef = useRef(null);

  // Request location & fetch discover users on mount
  useEffect(() => {
    initLocationAndProfiles();
  }, []);

  const initLocationAndProfiles = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        userCoordsRef.current = loc.coords;
        // Sync coords to backend profile in background
        updateProfile({
          location: {
            type: 'Point',
            coordinates: [loc.coords.longitude, loc.coords.latitude],
          },
        }).catch(() => {});
        await fetchProfiles({ lng: loc.coords.longitude, lat: loc.coords.latitude });
        return;
      }
    } catch (e) {
      console.log('Location error:', e.message);
    }
    await fetchProfiles();
  };

  const fetchProfiles = async (overrides = {}) => {
    try {
      setLoading(true);
      const lng = overrides.lng ?? userCoordsRef.current?.longitude;
      const lat = overrides.lat ?? userCoordsRef.current?.latitude;
      const gender = overrides.gender !== undefined ? overrides.gender : genderFilter;
      const dist   = overrides.maxDistance !== undefined ? overrides.maxDistance : maxDistance;

      const { data } = await getDiscoverUsers({ lng, lat, maxDistance: dist, gender });
      currentIndexRef.current = 0;
      setCurrentIndex(0);
      setProfiles(data.users);
    } catch (err) {
      console.log('Fetch profiles error:', err?.response?.data?.message);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    setFilterVisible(false);
    fetchProfiles({ gender: genderFilter, maxDistance });
  };

  const resetPosition = () => {
    Animated.spring(position, {
      toValue: { x: 0, y: 0 },
      useNativeDriver: false,
    }).start();
  };

  const handleSwipeComplete = async (direction) => {
    const profile = profilesRef.current[currentIndexRef.current];
    if (!profile) return;

    // Trigger haptic feedback on swipe
    try {
      if (direction === 'right') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (e) {}

    position.setValue({ x: 0, y: 0 });
    const newIdx = currentIndexRef.current + 1;
    currentIndexRef.current = newIdx;
    setCurrentIndex(newIdx);

    try {
      const { data } = await swipeUser({ swipedId: profile._id, direction });
      if (direction === 'right' && data.isMatch && data.match?._id) {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (e) {}
        setMatchInfo({ user: profile, matchId: data.match._id });
      }
    } catch (err) {
      console.log('Swipe API error:', err?.response?.data?.message);
    }
  };

  const forceSwipe = (direction) => {
    const x = direction === 'right' ? SW + 100 : -SW - 100;
    Animated.timing(position, {
      toValue: { x, y: 0 },
      duration: 250,
      useNativeDriver: false,
    }).start(() => handleSwipeComplete(direction));
  };

  // Refs for PanResponder callbacks (avoids stale closures)
  const forceSwipeRef    = useRef(null);
  const resetPositionRef = useRef(null);
  forceSwipeRef.current    = forceSwipe;
  resetPositionRef.current = resetPosition;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 5 || Math.abs(g.dy) > 5,
      onPanResponderMove: (_, g) => {
        position.setValue({ x: g.dx, y: g.dy });
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx > SWIPE_THRESHOLD)       forceSwipeRef.current('right');
        else if (g.dx < -SWIPE_THRESHOLD)  forceSwipeRef.current('left');
        else                               resetPositionRef.current();
      },
    })
  ).current;

  // Animated styles
  const rotate = position.x.interpolate({
    inputRange: [-SW / 2, 0, SW / 2],
    outputRange: ['-15deg', '0deg', '15deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = position.x.interpolate({
    inputRange: [-SW / 5, 0, SW / 5],
    outputRange: [0, 0, 1],
    extrapolate: 'clamp',
  });
  const nopeOpacity = position.x.interpolate({
    inputRange: [-SW / 5, 0, SW / 5],
    outputRange: [1, 0, 0],
    extrapolate: 'clamp',
  });

  const cardStyle = {
    transform: [
      { translateX: position.x },
      { translateY: position.y },
      { rotate },
    ],
  };

  const handleMessageMatch = () => {
    if (!matchInfo) return;
    const { matchId, user } = matchInfo;
    setMatchInfo(null);
    navigation.navigate('Chat', { matchId, otherUser: user });
  };

  // ── Render ───────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#FF4458" />
        <Text style={styles.loadingText}>Finding people near you...</Text>
      </View>
    );
  }

  const renderStack = () => {
    if (currentIndex >= profiles.length) {
      return (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>😮‍💨</Text>
          <Text style={styles.emptyTitle}>You've seen everyone!</Text>
          <Text style={styles.emptySub}>Try adjusting your filters or check back later</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={() => fetchProfiles()}>
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // Render top 3 cards (reversed so top card is last in DOM = renders on top)
    return profiles
      .slice(currentIndex, currentIndex + 3)
      .map((profile, i) => {
        const bgColor = CARD_COLORS[profiles.indexOf(profile) % CARD_COLORS.length];
        const isTop   = i === 0;
        const scale   = 1 - i * 0.04;
        const translateY = i * -10;
        const hasPhoto = profile.photos && profile.photos.length > 0;

        if (isTop) {
          return (
            <Animated.View
              key={profile._id}
              style={[styles.card, { backgroundColor: bgColor }, cardStyle]}
              {...panResponder.panHandlers}
            >
              {/* Photo background */}
              {hasPhoto ? (
                <Image
                  source={{ uri: profile.photos[0] }}
                  style={StyleSheet.absoluteFillObject}
                  resizeMode="cover"
                />
              ) : (
                /* Avatar initial fallback */
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{profile.name?.charAt(0).toUpperCase()}</Text>
                </View>
              )}

              {/* Safety menu button (Block / Report) */}
              <TouchableOpacity
                style={styles.cardSafetyBtn}
                onPress={() => setSafetyTarget(profile)}
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              >
                <Text style={styles.cardSafetyText}>⋯</Text>
              </TouchableOpacity>

              {/* LIKE stamp */}
              <Animated.View style={[styles.stamp, styles.likeStamp, { opacity: likeOpacity }]}>
                <Text style={styles.likeStampText}>LIKE 💚</Text>
              </Animated.View>
              {/* NOPE stamp */}
              <Animated.View style={[styles.stamp, styles.nopeStamp, { opacity: nopeOpacity }]}>
                <Text style={styles.nopeStampText}>NOPE ✕</Text>
              </Animated.View>

              {/* Info Overlay */}
              <View style={[styles.cardInfo, hasPhoto && styles.cardInfoWithPhoto]}>
                <View style={styles.nameRow}>
                  <Text style={styles.cardName}>
                    {profile.name}{profile.age ? `, ${profile.age}` : ''}
                  </Text>
                  {profile.distanceKm !== null && profile.distanceKm !== undefined && (
                    <View style={styles.distanceBadge}>
                      <Text style={styles.distanceBadgeText}>📍 {profile.distanceKm} km</Text>
                    </View>
                  )}
                </View>
                {profile.bio ? (
                  <Text style={styles.cardBio} numberOfLines={3}>{profile.bio}</Text>
                ) : null}
                {profile.interests?.length > 0 && (
                  <View style={styles.tagsRow}>
                    {profile.interests.slice(0, 4).map((interest) => (
                      <View key={interest} style={styles.tag}>
                        <Text style={styles.tagText}>{interest}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </Animated.View>
          );
        }

        // Background cards
        return (
          <View
            key={profile._id}
            style={[
              styles.card,
              { backgroundColor: bgColor, transform: [{ scale }, { translateY }], zIndex: -i },
            ]}
          >
            {hasPhoto && (
              <Image
                source={{ uri: profile.photos[0] }}
                style={StyleSheet.absoluteFillObject}
                resizeMode="cover"
              />
            )}
          </View>
        );
      })
      .reverse();
  };

  const hasActiveFilters = genderFilter !== 'all' || maxDistance !== null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🔥 Discover</Text>
        <TouchableOpacity
          style={[styles.filterBtn, hasActiveFilters && styles.filterBtnActive]}
          onPress={() => setFilterVisible(true)}
        >
          <Text style={[styles.filterBtnText, hasActiveFilters && styles.filterBtnTextActive]}>
            ⚙️ Filters
          </Text>
        </TouchableOpacity>
      </View>

      {/* Card stack */}
      <View style={styles.cardStack}>{renderStack()}</View>

      {/* Action buttons */}
      {currentIndex < profiles.length && (
        <View style={styles.actions}>
          <TouchableOpacity style={[styles.actionBtn, styles.nopeBtn]} onPress={() => forceSwipe('left')}>
            <Text style={styles.nopeBtnText}>✕</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, styles.likeBtn]} onPress={() => forceSwipe('right')}>
            <Text style={styles.likeBtnText}>♥</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Match Modal */}
      <Modal visible={!!matchInfo} transparent animationType="fade">
        <View style={styles.matchOverlay}>
          <Text style={styles.matchEmoji}>🎉</Text>
          <Text style={styles.matchTitle}>It's a Match!</Text>
          <Text style={styles.matchSub}>
            You and {matchInfo?.user?.name} liked each other
          </Text>
          <TouchableOpacity style={styles.matchBtn} onPress={handleMessageMatch}>
            <Text style={styles.matchBtnText}>Send a Message 💬</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.keepSwipingBtn} onPress={() => setMatchInfo(null)}>
            <Text style={styles.keepSwipingText}>Keep Swiping</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Filter Modal */}
      <Modal visible={filterVisible} transparent animationType="slide">
        <View style={styles.filterOverlay}>
          <View style={styles.filterSheet}>
            <Text style={styles.filterTitle}>Discovery Preferences</Text>

            <Text style={styles.filterLabel}>Show Me</Text>
            <View style={styles.optionsRow}>
              {GENDER_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionChip, genderFilter === opt.value && styles.optionChipActive]}
                  onPress={() => setGenderFilter(opt.value)}
                >
                  <Text style={[styles.optionText, genderFilter === opt.value && styles.optionTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.filterLabel}>Maximum Distance</Text>
            <View style={styles.optionsRow}>
              {DISTANCE_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={String(opt.value)}
                  style={[styles.optionChip, maxDistance === opt.value && styles.optionChipActive]}
                  onPress={() => setMaxDistance(opt.value)}
                >
                  <Text style={[styles.optionText, maxDistance === opt.value && styles.optionTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.applyBtn} onPress={applyFilters}>
              <Text style={styles.applyBtnText}>Apply Filters</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setFilterVisible(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <SafetyModal
        visible={!!safetyTarget}
        onClose={() => setSafetyTarget(null)}
        targetUser={safetyTarget}
        onBlocked={(blockedId) => {
          position.setValue({ x: 0, y: 0 });
          setProfiles((prev) => prev.filter((p) => String(p._id) !== String(blockedId)));
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#F8F8F8' },
  centered:    { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#aaa', fontSize: 15 },

  header: {
    paddingTop: 56, paddingBottom: 12, paddingHorizontal: 24,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  headerTitle:         { fontSize: 28, fontWeight: '800', color: '#1a1a1a' },
  filterBtn:           { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee' },
  filterBtnActive:     { backgroundColor: '#FFF0F2', borderColor: '#FF4458' },
  filterBtnText:       { fontSize: 13, fontWeight: '700', color: '#555' },
  filterBtnTextActive: { color: '#FF4458' },

  cardStack: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  card: {
    position: 'absolute',
    width: SW - 32,
    height: SH * 0.58,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },

  stamp: {
    position: 'absolute',
    top: 36,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 3,
    zIndex: 10,
  },
  likeStamp:     { right: 20, borderColor: '#2ECC71', transform: [{ rotate: '15deg' }] },
  nopeStamp:     { left: 20,  borderColor: '#E74C3C', transform: [{ rotate: '-15deg' }] },
  likeStampText: { color: '#2ECC71', fontWeight: '900', fontSize: 22, letterSpacing: 2 },
  nopeStampText: { color: '#E74C3C', fontWeight: '900', fontSize: 22, letterSpacing: 2 },

  avatarCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'absolute',
    top: '28%',
  },
  avatarText: { fontSize: 48, fontWeight: '800', color: '#fff' },

  cardSafetyBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardSafetyText: { color: '#fff', fontSize: 20, fontWeight: '800', marginTop: -2 },

  cardInfo: {
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.35)',
    padding: 20,
    paddingBottom: 24,
  },
  cardInfoWithPhoto: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  distanceBadge: {
    backgroundColor: 'rgba(255, 68, 88, 0.85)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  distanceBadgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  cardName: { fontSize: 24, fontWeight: '800', color: '#fff' },
  cardBio:  { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginBottom: 10, lineHeight: 20 },
  tagsRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag:      { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  tagText:  { color: '#fff', fontSize: 12, fontWeight: '600' },

  actions:   { flexDirection: 'row', justifyContent: 'center', gap: 32, paddingVertical: 24 },
  actionBtn: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
  nopeBtn:   { backgroundColor: '#fff', shadowColor: '#E74C3C' },
  likeBtn:   { backgroundColor: '#FF4458', shadowColor: '#FF4458' },
  nopeBtnText: { fontSize: 26, color: '#E74C3C' },
  likeBtnText: { fontSize: 26, color: '#fff' },

  emptyState: { alignItems: 'center', paddingHorizontal: 32 },
  emptyEmoji: { fontSize: 64, marginBottom: 16 },
  emptyTitle: { fontSize: 22, fontWeight: '800', color: '#333', marginBottom: 8 },
  emptySub:   { fontSize: 14, color: '#aaa', textAlign: 'center', marginBottom: 24 },
  refreshBtn: { paddingHorizontal: 28, paddingVertical: 12, borderRadius: 24, backgroundColor: '#FF4458' },
  refreshText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  matchOverlay:   { flex: 1, backgroundColor: 'rgba(255,68,88,0.95)', justifyContent: 'center', alignItems: 'center', padding: 32 },
  matchEmoji:     { fontSize: 72, marginBottom: 16 },
  matchTitle:     { fontSize: 42, fontWeight: '900', color: '#fff', marginBottom: 10 },
  matchSub:       { fontSize: 18, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginBottom: 40 },
  matchBtn:       { backgroundColor: '#fff', borderRadius: 32, paddingHorizontal: 36, paddingVertical: 16, marginBottom: 16 },
  matchBtnText:   { color: '#FF4458', fontWeight: '800', fontSize: 17 },
  keepSwipingBtn: { paddingVertical: 10 },
  keepSwipingText:{ color: '#fff', fontWeight: '600', fontSize: 15, opacity: 0.9 },

  filterOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  filterSheet:   { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  filterTitle:   { fontSize: 22, fontWeight: '800', color: '#1a1a1a', marginBottom: 20 },
  filterLabel:   { fontSize: 14, fontWeight: '700', color: '#555', marginBottom: 10, marginTop: 8 },
  optionsRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  optionChip:    { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#ddd', backgroundColor: '#fff' },
  optionChipActive: { backgroundColor: '#FF4458', borderColor: '#FF4458' },
  optionText:       { fontSize: 13, color: '#555', fontWeight: '600' },
  optionTextActive: { color: '#fff', fontWeight: '700' },
  applyBtn:      { backgroundColor: '#FF4458', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 12 },
  applyBtnText:  { color: '#fff', fontSize: 16, fontWeight: '800' },
  cancelBtn:     { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  cancelBtnText: { color: '#999', fontSize: 15, fontWeight: '600' },
});

export default DiscoverScreen;
