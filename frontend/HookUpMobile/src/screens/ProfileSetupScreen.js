import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { updateProfile, uploadProfilePhoto } from '../api/profile';

const ALL_INTERESTS = [
  '🎵 Music', '🏔️ Hiking', '✈️ Travel', '🍳 Cooking', '🎮 Gaming',
  '🎬 Movies', '💪 Fitness', '📸 Photography', '📚 Reading', '💃 Dancing',
  '🎨 Art', '⚽ Sports', '☕ Coffee', '🧘 Yoga', '🐾 Pets',
  '🍷 Wine', '🎤 Karaoke', '🏄 Surfing', '🧗 Climbing', '🎭 Theatre',
];

const ProfileSetupScreen = ({ navigation }) => {
  const { user, updateUser } = useAuth();
  const [bio, setBio]                       = useState('');
  const [selected, setSelected]             = useState([]);
  const [photoUri, setPhotoUri]             = useState(null);
  const [loading, setLoading]               = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const toggleInterest = (item) => {
    setSelected((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handlePickPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow photo library access to upload a picture.');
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
        const { data } = await uploadProfilePhoto(result.assets[0].uri);
        setPhotoUri(data.photoUrl);
        if (data.user) updateUser(data.user);
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (e) {}
      }
    } catch (e) {
      console.log('Setup photo upload error:', e);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async () => {
    if (!bio.trim()) {
      Alert.alert('Add a bio', 'Tell people a little about yourself!');
      return;
    }
    if (selected.length < 1) {
      Alert.alert('Pick interests', 'Select at least one interest.');
      return;
    }

    try {
      setLoading(true);
      const { data } = await updateProfile({
        bio: bio.trim(),
        interests: selected,
        photos: photoUri ? [photoUri] : [],
      });
      if (data.user) updateUser(data.user);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {}
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save profile.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Set up your profile</Text>
        <Text style={styles.subtitle}>Hi {user?.name}! Let people know who you are 👋</Text>

        {/* Photo Picker */}
        <View style={styles.photoCenter}>
          <TouchableOpacity style={styles.photoBox} onPress={handlePickPhoto} disabled={uploadingPhoto}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.photoImg} />
            ) : uploadingPhoto ? (
              <ActivityIndicator color="#FF4458" />
            ) : (
              <>
                <Text style={styles.photoEmoji}>📷</Text>
                <Text style={styles.photoPrompt}>Add Profile Photo</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Bio */}
        <Text style={styles.label}>Your bio</Text>
        <TextInput
          style={styles.bioInput}
          placeholder="Write something interesting about yourself..."
          placeholderTextColor="#aaa"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={500}
          textAlignVertical="top"
        />
        <Text style={styles.charCount}>{bio.length}/500</Text>

        {/* Interests */}
        <Text style={styles.label}>Your interests</Text>
        <Text style={styles.sublabel}>Pick what you love ({selected.length} selected)</Text>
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

        {/* Save button */}
        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleSave}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnText}>Let's Go 🔥</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipBtn}
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] })}
        >
          <Text style={styles.skipText}>Skip for now</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  inner: { padding: 24, paddingTop: 56, paddingBottom: 40 },
  title: { fontSize: 30, fontWeight: '800', color: '#1a1a1a', marginBottom: 6 },
  subtitle: { fontSize: 15, color: '#888', marginBottom: 24 },

  photoCenter: { alignItems: 'center', marginBottom: 28 },
  photoBox: {
    width: 120, height: 150, borderRadius: 16,
    borderWidth: 2, borderStyle: 'dashed', borderColor: '#FF4458',
    backgroundColor: '#FFF5F6',
    justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden',
  },
  photoImg: { width: '100%', height: '100%' },
  photoEmoji: { fontSize: 32, marginBottom: 4 },
  photoPrompt: { fontSize: 12, color: '#FF4458', fontWeight: '700' },

  label: { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 10 },
  sublabel: { fontSize: 13, color: '#aaa', marginBottom: 12, marginTop: -6 },
  bioInput: {
    backgroundColor: '#F7F7F7',
    borderRadius: 14,
    padding: 16,
    fontSize: 15,
    color: '#333',
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#eee',
    marginBottom: 4,
  },
  charCount: { textAlign: 'right', fontSize: 12, color: '#bbb', marginBottom: 24 },
  interestsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 32 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: '#FF4458', borderColor: '#FF4458' },
  chipText: { fontSize: 13, color: '#555', fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  btn: {
    backgroundColor: '#FF4458',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#FF4458',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 16,
  },
  btnDisabled: { opacity: 0.7 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  skipBtn: { alignItems: 'center', paddingVertical: 8 },
  skipText: { color: '#bbb', fontSize: 14 },
});

export default ProfileSetupScreen;
