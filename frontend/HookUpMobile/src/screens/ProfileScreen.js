import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, ActivityIndicator, Alert,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { updateProfile, uploadProfilePhoto, deleteProfilePhoto } from '../api/profile';

const ALL_INTERESTS = [
  '🎵 Music', '🏔️ Hiking', '✈️ Travel', '🍳 Cooking', '🎮 Gaming',
  '🎬 Movies', '💪 Fitness', '📸 Photography', '📚 Reading', '💃 Dancing',
  '🎨 Art', '⚽ Sports', '☕ Coffee', '🧘 Yoga', '🐾 Pets',
  '🍷 Wine', '🎤 Karaoke', '🏄 Surfing', '🧗 Climbing', '🎭 Theatre',
];

const ProfileScreen = () => {
  const { user, updateUser, logout } = useAuth();
  const [bio, setBio]                       = useState(user?.bio || '');
  const [selected, setSelected]             = useState(user?.interests || []);
  const [photos, setPhotos]                 = useState(user?.photos || []);
  const [loading, setLoading]               = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saved, setSaved]                   = useState(false);

  const toggleInterest = (item) => {
    setSelected((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handlePickPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please grant camera roll permissions to upload profile photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 5],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setUploadingPhoto(true);
        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch (e) {}

        const { data } = await uploadProfilePhoto(result.assets[0].uri);
        const updatedPhotos = data.user?.photos || [...photos, data.photoUrl];
        setPhotos(updatedPhotos);
        if (data.user) updateUser(data.user);

        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (e) {}

        Alert.alert('Success', 'Profile photo uploaded!');
      }
    } catch (err) {
      console.log('Upload error:', err);
      Alert.alert('Upload Failed', err.response?.data?.message || 'Could not upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSetMainPhoto = async (index) => {
    if (index === 0) return;
    const reordered = [photos[index], ...photos.filter((_, i) => i !== index)];
    setPhotos(reordered);
    try {
      const { data } = await updateProfile({ photos: reordered });
      if (data.user) updateUser(data.user);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Could not reorder photo.');
    }
  };

  const handleDeletePhoto = (photoUrl) => {
    Alert.alert('Remove Photo', 'Delete this photo from your profile?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const { data } = await deleteProfilePhoto(photoUrl);
            const updatedPhotos = data.user?.photos || photos.filter((p) => p !== photoUrl);
            setPhotos(updatedPhotos);
            if (data.user) updateUser(data.user);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Failed to delete photo.');
          }
        },
      },
    ]);
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      const { data } = await updateProfile({ bio: bio.trim(), interests: selected, photos });
      if (data.user) updateUser(data.user);
      setSaved(true);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {}
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to save.');
    } finally {
      setLoading(false);
    }
  };

  const initials = user?.name?.split(' ').map((n) => n[0]).join('').toUpperCase();
  const mainPhoto = photos?.[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.inner}>
      {/* Avatar Header with Camera Icon */}
      <View style={styles.avatarWrapper}>
        <TouchableOpacity style={styles.avatarTouch} onPress={handlePickPhoto} disabled={uploadingPhoto}>
          {mainPhoto ? (
            <Image source={{ uri: mainPhoto }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          <View style={styles.cameraBadge}>
            {uploadingPhoto ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.cameraIcon}>📷</Text>
            )}
          </View>
        </TouchableOpacity>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.meta}>
          {user?.age ? `${user.age} · ` : ''}{user?.gender || ''}
        </Text>
      </View>

      {/* Photo Gallery Grid */}
      <Text style={styles.label}>Photos</Text>
      <Text style={styles.sublabel}>Tap a photo to make it your main photo</Text>
      <View style={styles.photosRow}>
        {photos.map((uri, idx) => (
          <View key={`${uri}-${idx}`} style={styles.photoThumbWrapper}>
            <TouchableOpacity onPress={() => handleSetMainPhoto(idx)} activeOpacity={0.85}>
              <Image source={{ uri }} style={styles.photoThumb} />
            </TouchableOpacity>
            {idx === 0 && (
              <View style={styles.mainBadge}>
                <Text style={styles.mainBadgeText}>Main</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.deletePhotoBtn}
              onPress={() => handleDeletePhoto(uri)}
              hitSlop={{ top: 6, right: 6, bottom: 6, left: 6 }}
            >
              <Text style={styles.deletePhotoText}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        {photos.length < 6 && (
          <TouchableOpacity
            style={styles.addPhotoBox}
            onPress={handlePickPhoto}
            disabled={uploadingPhoto}
          >
            {uploadingPhoto ? (
              <ActivityIndicator color="#FF4458" />
            ) : (
              <>
                <Text style={styles.addPhotoPlus}>+</Text>
                <Text style={styles.addPhotoText}>Add Photo</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Bio */}
      <Text style={styles.label}>Bio</Text>
      <TextInput
        style={styles.bioInput}
        value={bio}
        onChangeText={setBio}
        placeholder="Tell people about yourself..."
        placeholderTextColor="#aaa"
        multiline
        maxLength={500}
        textAlignVertical="top"
      />
      <Text style={styles.charCount}>{bio.length}/500</Text>

      {/* Interests */}
      <Text style={styles.label}>Interests</Text>
      <View style={styles.interestsGrid}>
        {ALL_INTERESTS.map((item) => (
          <TouchableOpacity
            key={item}
            style={[styles.chip, selected.includes(item) && styles.chipActive]}
            onPress={() => toggleInterest(item)}
          >
            <Text style={[styles.chipText, selected.includes(item) && styles.chipTextActive]}>
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Save Button */}
      <TouchableOpacity
        style={[styles.saveBtn, (loading || saved) && styles.saveBtnAlt]}
        onPress={handleSave}
        disabled={loading || saved}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveBtnText}>{saved ? '✓ Saved!' : 'Save Changes'}</Text>
        }
      </TouchableOpacity>

      {/* Logout */}
      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  inner:     { padding: 24, paddingTop: 56, paddingBottom: 48 },

  avatarWrapper: { alignItems: 'center', marginBottom: 28 },
  avatarTouch:   { position: 'relative', marginBottom: 12 },
  avatar: {
    width: 104, height: 104, borderRadius: 52,
    backgroundColor: '#FF4458',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#FF4458', shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
  },
  avatarImage: {
    width: 104, height: 104, borderRadius: 52,
    borderWidth: 3, borderColor: '#FF4458',
  },
  avatarText: { fontSize: 40, fontWeight: '800', color: '#fff' },
  cameraBadge: {
    position: 'absolute', bottom: 0, right: 0,
    backgroundColor: '#FF4458', width: 34, height: 34, borderRadius: 17,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#fff',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, elevation: 3,
  },
  cameraIcon: { fontSize: 16 },

  name:  { fontSize: 24, fontWeight: '800', color: '#1a1a1a' },
  meta:  { fontSize: 14, color: '#aaa', marginTop: 4, textTransform: 'capitalize' },

  label:    { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 10 },
  sublabel: { fontSize: 12, color: '#aaa', marginTop: -6, marginBottom: 12 },

  photosRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  photoThumbWrapper: { position: 'relative' },
  photoThumb: { width: 90, height: 115, borderRadius: 12, backgroundColor: '#eee' },
  mainBadge: {
    position: 'absolute', bottom: 6, left: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
  },
  mainBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  deletePhotoBtn: {
    position: 'absolute', top: 4, right: 4,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center', alignItems: 'center',
  },
  deletePhotoText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  addPhotoBox: {
    width: 90, height: 115, borderRadius: 12,
    borderWidth: 2, borderStyle: 'dashed', borderColor: '#FF4458',
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#FFF5F6',
  },
  addPhotoPlus: { fontSize: 26, color: '#FF4458', fontWeight: '700' },
  addPhotoText: { fontSize: 11, color: '#FF4458', fontWeight: '600', marginTop: 2 },

  bioInput:  {
    backgroundColor: '#F7F7F7', borderRadius: 14, padding: 16,
    fontSize: 15, color: '#333', minHeight: 100,
    borderWidth: 1, borderColor: '#eee', marginBottom: 4,
  },
  charCount: { textAlign: 'right', fontSize: 12, color: '#bbb', marginBottom: 24 },

  interestsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 32 },
  chip:          { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 24, borderWidth: 1.5, borderColor: '#ddd', backgroundColor: '#fff' },
  chipActive:    { backgroundColor: '#FF4458', borderColor: '#FF4458' },
  chipText:      { fontSize: 13, color: '#555', fontWeight: '500' },
  chipTextActive:{ color: '#fff', fontWeight: '700' },

  saveBtn:    { backgroundColor: '#FF4458', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 14, shadowColor: '#FF4458', shadowOpacity: 0.3, shadowRadius: 10, elevation: 4 },
  saveBtnAlt: { backgroundColor: '#27AE60' },
  saveBtnText:{ color: '#fff', fontSize: 16, fontWeight: '800' },

  logoutBtn:  { alignItems: 'center', paddingVertical: 14 },
  logoutText: { color: '#E74C3C', fontSize: 15, fontWeight: '600' },
});

export default ProfileScreen;
