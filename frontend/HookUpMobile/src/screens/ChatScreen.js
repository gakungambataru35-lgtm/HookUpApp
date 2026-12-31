import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
  SafeAreaView, Image, Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { getChatHistory } from '../api/chat';
import SafetyModal from '../components/SafetyModal';

const PAGE_SIZE = 50;

const ChatScreen = ({ route, navigation }) => {
  const { matchId, otherUser } = route.params;
  const { user }      = useAuth();
  const { getSocket } = useSocket();
  const myUserId      = user?._id || user?.id;

  // Stored newest-first for inverted FlatList (index 0 = bottom / newest)
  const [messages, setMessages]       = useState([]);
  const [inputText, setInputText]     = useState('');
  const [loading, setLoading]         = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore]         = useState(false);
  const [isTyping, setIsTyping]       = useState(false);
  const [safetyVisible, setSafetyVisible] = useState(false);

  const flatListRef       = useRef(null);
  const typingTimeoutRef  = useRef(null);
  const socketHandlersRef = useRef({});
  const loadingMoreRef    = useRef(false);

  // ── Set navigation header ───────────────────────────
  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: otherUser?.name || 'Chat',
      headerStyle:      { backgroundColor: '#fff' },
      headerTintColor:  '#FF4458',
      headerTitleStyle: { fontWeight: '800', color: '#1a1a1a' },
      headerBackTitleVisible: false,
      headerRight: () => (
        <TouchableOpacity
          onPress={() => setSafetyVisible(true)}
          style={styles.headerMenuBtn}
          hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
        >
          <Text style={styles.headerMenuText}>⋯</Text>
        </TouchableOpacity>
      ),
    });
  }, [otherUser]);

  // ── Load newest 50 + subscribe to socket events ─────
  useEffect(() => {
    loadInitialHistory();
    setupSocket();
    return () => teardownSocket();
  }, [matchId]);

  const loadInitialHistory = async () => {
    try {
      setLoading(true);
      const { data } = await getChatHistory(matchId, { limit: PAGE_SIZE });
      setMessages([...(data.messages || [])].reverse());
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      console.log('Chat history error:', err?.response?.data?.message);
    } finally {
      setLoading(false);
    }
  };

  const loadOlderMessages = async () => {
    if (!hasMore || loadingMoreRef.current || messages.length === 0) return;

    const oldestMsg = messages[messages.length - 1];
    if (!oldestMsg?._id) return;

    try {
      loadingMoreRef.current = true;
      setLoadingMore(true);
      const { data } = await getChatHistory(matchId, {
        before: oldestMsg._id,
        limit: PAGE_SIZE,
      });

      const olderNewestFirst = [...(data.messages || [])].reverse();
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => String(m._id)));
        const uniqueOlder = olderNewestFirst.filter((m) => !seen.has(String(m._id)));
        return [...prev, ...uniqueOlder];
      });
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      console.log('Load older messages error:', err?.response?.data?.message);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  const setupSocket = () => {
    const socket = getSocket();
    if (!socket) return;

    // Join room
    socket.emit('join_room', { matchId });

    // Define handlers inline so cleanup can reference them
    const onReceiveMessage = (msg) => {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {}
      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(msg._id))) return prev;
        return [msg, ...prev];
      });
    };

    const onUserTyping = ({ userId }) => {
      if (String(userId) !== String(myUserId)) setIsTyping(true);
    };

    const onUserStopTyping = ({ userId }) => {
      if (String(userId) !== String(myUserId)) setIsTyping(false);
    };

    const onMatchEnded = ({ matchId: endedId }) => {
      if (String(endedId) === String(matchId)) {
        Alert.alert('Chat Unavailable', 'This match has ended.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    };

    socket.on('receive_message',  onReceiveMessage);
    socket.on('user_typing',      onUserTyping);
    socket.on('user_stop_typing', onUserStopTyping);
    socket.on('match_ended',      onMatchEnded);

    // Mark messages as read when entering chat
    socket.emit('mark_read', { matchId });

    // Store handlers on ref for cleanup
    socketHandlersRef.current = {
      onReceiveMessage,
      onUserTyping,
      onUserStopTyping,
      onMatchEnded,
    };
  };

  const teardownSocket = () => {
    const socket = getSocket();
    if (!socket) return;
    const { onReceiveMessage, onUserTyping, onUserStopTyping, onMatchEnded } = socketHandlersRef.current;
    if (onReceiveMessage)  socket.off('receive_message',  onReceiveMessage);
    if (onUserTyping)      socket.off('user_typing',      onUserTyping);
    if (onUserStopTyping)  socket.off('user_stop_typing', onUserStopTyping);
    if (onMatchEnded)      socket.off('match_ended',      onMatchEnded);
    clearTimeout(typingTimeoutRef.current);
  };

  // ── Send message ────────────────────────────────────
  const handleSend = () => {
    const content = inputText.trim();
    if (!content) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}

    const socket = getSocket();
    if (socket) {
      socket.emit('send_message', { matchId, content });
      socket.emit('stop_typing', { matchId });
    }
    setInputText('');
    clearTimeout(typingTimeoutRef.current);
  };

  // ── Typing indicator ────────────────────────────────
  const handleInputChange = (text) => {
    setInputText(text);
    const socket = getSocket();
    if (!socket) return;

    socket.emit('typing', { matchId });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('stop_typing', { matchId });
    }, 1500);
  };

  // ── Render a single message bubble ─────────────────
  const renderMessage = ({ item, index }) => {
    const isMe = String(item.sender?._id || item.sender) === String(myUserId);
    const time = new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // In newest-first array, index + 1 is the visually older message above this one
    const olderMsg = messages[index + 1];
    const showDate = index === messages.length - 1 || !sameDay(olderMsg?.createdAt, item.createdAt);

    return (
      <View>
        {showDate && (
          <View style={styles.dateDivider}>
            <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
          </View>
        )}
        <View style={[styles.bubbleRow, isMe ? styles.bubbleRowMe : styles.bubbleRowThem]}>
          {!isMe && (
            otherUser?.photos?.[0] ? (
              <Image source={{ uri: otherUser.photos[0] }} style={styles.miniAvatarImage} />
            ) : (
              <View style={styles.miniAvatar}>
                <Text style={styles.miniAvatarText}>
                  {otherUser?.name?.charAt(0).toUpperCase()}
                </Text>
              </View>
            )
          )}
          <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
            <Text style={[styles.bubbleText, isMe ? styles.bubbleTextMe : styles.bubbleTextThem]}>
              {item.content}
            </Text>
            <Text style={[styles.timeText, isMe ? styles.timeMe : styles.timeThem]}>
              {time}
            </Text>
          </View>
        </View>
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
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Message list (inverted: newest at bottom, scrolling up loads older) */}
        <FlatList
          ref={flatListRef}
          data={messages}
          inverted={messages.length > 0}
          keyExtractor={(item) => String(item._id)}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          onEndReached={loadOlderMessages}
          onEndReachedThreshold={0.2}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loadingMore}>
                <ActivityIndicator size="small" color="#FF4458" />
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatEmoji}>👋</Text>
              <Text style={styles.emptyChatText}>Say hi to {otherUser?.name}!</Text>
            </View>
          }
        />

        {/* Typing indicator */}
        {isTyping && (
          <View style={styles.typingRow}>
            <View style={styles.typingBubble}>
              <Text style={styles.typingText}>
                {otherUser?.name} is typing
                <Text style={styles.typingDots}> ●●●</Text>
              </Text>
            </View>
          </View>
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={handleInputChange}
            placeholder={`Message ${otherUser?.name}...`}
            placeholderTextColor="#bbb"
            multiline
            maxLength={1000}
          />
          <TouchableOpacity
            style={[styles.sendBtn, !inputText.trim() && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!inputText.trim()}
          >
            <Text style={styles.sendBtnText}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <SafetyModal
        visible={safetyVisible}
        onClose={() => setSafetyVisible(false)}
        targetUser={otherUser}
        matchId={matchId}
        onUnmatched={() => navigation.goBack()}
        onBlocked={() => navigation.goBack()}
      />
    </SafeAreaView>
  );
};

// ── Helpers ─────────────────────────────────────────
const sameDay = (d1, d2) => {
  if (!d1 || !d2) return false;
  const a = new Date(d1), b = new Date(d2);
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth()    === b.getMonth()    &&
         a.getDate()     === b.getDate();
};

const formatDate = (dateStr) => {
  const d    = new Date(dateStr);
  const now  = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fff' },
  flex:        { flex: 1 },
  centered:    { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerMenuBtn:  { paddingHorizontal: 8, paddingVertical: 4 },
  headerMenuText: { fontSize: 22, fontWeight: '800', color: '#333' },
  messageList: { padding: 16, paddingBottom: 8 },
  loadingMore: { paddingVertical: 12, alignItems: 'center' },

  dateDivider: { alignItems: 'center', marginVertical: 12 },
  dateText:    { fontSize: 12, color: '#bbb', fontWeight: '600', backgroundColor: '#F5F5F5', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },

  bubbleRow:     { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 6 },
  bubbleRowMe:   { justifyContent: 'flex-end' },
  bubbleRowThem: { justifyContent: 'flex-start' },

  miniAvatar:     { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FF4458', justifyContent: 'center', alignItems: 'center', marginRight: 6 },
  miniAvatarText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  miniAvatarImage:{ width: 28, height: 28, borderRadius: 14, marginRight: 6, backgroundColor: '#eee' },

  bubble:        { maxWidth: '72%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMe:      { backgroundColor: '#FF4458', borderBottomRightRadius: 4 },
  bubbleThem:    { backgroundColor: '#F0F0F0', borderBottomLeftRadius: 4 },
  bubbleText:    { fontSize: 15, lineHeight: 20 },
  bubbleTextMe:  { color: '#fff' },
  bubbleTextThem:{ color: '#1a1a1a' },
  timeText:      { fontSize: 10, marginTop: 4 },
  timeMe:        { color: 'rgba(255,255,255,0.65)', textAlign: 'right' },
  timeThem:      { color: '#bbb' },

  typingRow:    { paddingHorizontal: 16, paddingBottom: 4 },
  typingBubble: { backgroundColor: '#F0F0F0', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderBottomLeftRadius: 4, alignSelf: 'flex-start' },
  typingText:   { fontSize: 13, color: '#888' },
  typingDots:   { color: '#FF4458' },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1a1a1a',
    maxHeight: 100,
    marginRight: 8,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#FF4458',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#FF4458', shadowOpacity: 0.3, shadowRadius: 6, elevation: 3,
  },
  sendBtnDisabled: { backgroundColor: '#ddd', shadowOpacity: 0 },
  sendBtnText:     { color: '#fff', fontSize: 20, fontWeight: '800', marginTop: -2 },

  emptyChat:     { flex: 1, alignItems: 'center', paddingTop: 80 },
  emptyChatEmoji:{ fontSize: 48, marginBottom: 12 },
  emptyChatText: { fontSize: 16, color: '#aaa' },
});

export default ChatScreen;
