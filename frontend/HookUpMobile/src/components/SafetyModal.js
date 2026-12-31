import React, { useState, useEffect } from 'react';
import {
  Modal, View, Text, TouchableOpacity, TextInput,
  StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { unmatchUser, blockUser, reportUser } from '../api/safety';

const REPORT_REASONS = [
  { label: 'Harassment',            value: 'harassment' },
  { label: 'Inappropriate Content', value: 'inappropriate_content' },
  { label: 'Fake Profile',          value: 'fake_profile' },
  { label: 'Spam / Scam',           value: 'spam' },
  { label: 'Underage',              value: 'underage' },
  { label: 'Other',                 value: 'other' },
];

const SafetyModal = ({
  visible,
  onClose,
  targetUser,
  matchId = null,
  reportOnly = false,
  onUnmatched,
  onBlocked,
  onReported,
}) => {
  const [mode, setMode]       = useState(reportOnly ? 'report' : 'menu'); // 'menu' | 'report'
  const [reason, setReason]   = useState('harassment');
  const [details, setDetails] = useState('');
  const [busy, setBusy]       = useState(false);

  useEffect(() => {
    if (visible) {
      setMode(reportOnly ? 'report' : 'menu');
      setReason('harassment');
      setDetails('');
    }
  }, [visible, reportOnly]);

  const targetId   = targetUser?._id || targetUser?.id;
  const targetName = targetUser?.name || 'this user';

  const resetAndClose = () => {
    setMode(reportOnly ? 'report' : 'menu');
    setReason('harassment');
    setDetails('');
    onClose?.();
  };

  const handleUnmatch = () => {
    if (!matchId || busy) return;
    Alert.alert(
      `Unmatch ${targetName}?`,
      'This will permanently remove the match and all messages for both of you.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unmatch',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusy(true);
              await unmatchUser(matchId);
              resetAndClose();
              onUnmatched?.();
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Failed to unmatch.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleBlock = () => {
    if (!targetId || busy) return;
    Alert.alert(
      `Block ${targetName}?`,
      'You will both be hidden from each other in discover, matches, profiles, and chat, and any existing match will end.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusy(true);
              await blockUser(targetId);
              resetAndClose();
              onBlocked?.(targetId);
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Failed to block user.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleConfirmReport = () => {
    if (!targetId || busy) return;
    const selectedLabel = REPORT_REASONS.find((r) => r.value === reason)?.label || reason;
    Alert.alert(
      `Report ${targetName}?`,
      `Submit a report for "${selectedLabel}"?${matchId ? ' Recent chat messages will be saved with the report.' : ''}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit Report',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusy(true);
              await reportUser({
                reportedUserId: targetId,
                reason,
                details: details.trim(),
                matchId,
              });
              resetAndClose();
              Alert.alert('Report Submitted', 'Thank you. Our team will review this report.');
              onReported?.(targetId);
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Failed to submit report.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          {busy ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#FF4458" />
            </View>
          ) : mode === 'menu' ? (
            <>
              <Text style={styles.title}>Safety Options</Text>
              <Text style={styles.subtitle}>Manage {targetName}</Text>

              {matchId && (
                <TouchableOpacity style={styles.actionRow} onPress={handleUnmatch}>
                  <Text style={styles.actionText}>💔  Unmatch {targetName}</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={styles.actionRow} onPress={handleBlock}>
                <Text style={[styles.actionText, styles.dangerText]}>🚫  Block {targetName}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionRow} onPress={() => setMode('report')}>
                <Text style={[styles.actionText, styles.dangerText]}>🚩  Report {targetName}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.cancelBtn} onPress={resetAndClose}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.title}>Report {targetName}</Text>
              <Text style={styles.subtitle}>Select a reason</Text>

              <View style={styles.reasonsGrid}>
                {REPORT_REASONS.map((r) => (
                  <TouchableOpacity
                    key={r.value}
                    style={[styles.chip, reason === r.value && styles.chipActive]}
                    onPress={() => setReason(r.value)}
                  >
                    <Text style={[styles.chipText, reason === r.value && styles.chipTextActive]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={styles.detailsInput}
                value={details}
                onChangeText={setDetails}
                placeholder="Optional details..."
                placeholderTextColor="#aaa"
                multiline
                maxLength={1000}
                textAlignVertical="top"
              />

              <TouchableOpacity style={styles.submitBtn} onPress={handleConfirmReport}>
                <Text style={styles.submitText}>Submit Report</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => (reportOnly ? resetAndClose() : setMode('menu'))}
              >
                <Text style={styles.cancelText}>{reportOnly ? 'Cancel' : 'Back'}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:   { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  loadingBox: { paddingVertical: 40, alignItems: 'center' },

  title:    { fontSize: 20, fontWeight: '800', color: '#1a1a1a' },
  subtitle: { fontSize: 13, color: '#999', marginTop: 2, marginBottom: 16 },

  actionRow: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f2',
  },
  actionText: { fontSize: 16, fontWeight: '600', color: '#222' },
  dangerText: { color: '#E74C3C' },

  reasonsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip:        { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#ddd', backgroundColor: '#fff' },
  chipActive:  { backgroundColor: '#FF4458', borderColor: '#FF4458' },
  chipText:    { fontSize: 13, color: '#555', fontWeight: '600' },
  chipTextActive: { color: '#fff', fontWeight: '700' },

  detailsInput: {
    backgroundColor: '#F7F7F7',
    borderRadius: 12,
    padding: 12,
    minHeight: 84,
    fontSize: 14,
    color: '#333',
    borderWidth: 1,
    borderColor: '#eee',
    marginBottom: 16,
  },

  submitBtn:  { backgroundColor: '#E74C3C', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginBottom: 8 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  cancelBtn:  { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  cancelText: { color: '#888', fontSize: 15, fontWeight: '600' },
});

export default SafetyModal;
