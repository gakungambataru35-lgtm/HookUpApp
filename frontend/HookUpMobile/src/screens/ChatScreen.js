import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
  SafeAreaView, Image,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { getChatHistory } from '../api/chat';

const ChatScreen = ({ route, navigation }) => {
  const { matchId, otherUser } = route.params;
  const { user }      = useAuth();
  const { getSocket } = useSocket();
  const myUserId      = user?._id || user?.id;

  const [messages, setMessages]   = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading]     = useState(true);
  const [isTyping, setIsTyping]   = useState(false);

  const flatListRef       = useRef(null);
  const typingTimeoutRef  = useRef(null);
  const socketHandlersRef = useRef({});

  // ── Set navigation header ───────────────────────────
  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: otherUser?.name || 'Chat',
      headerStyle:      { backgroundColor: '#fff' },
      headerTintColor:  '#FF4458',
      headerTitleStyle: { fontWeight: '800', color: '#1a1a1a' },
      headerBackTitleVisible: false,
    });
  }, [otherUser]);

  // ── Load history + subscribe to socket events ───────
  useEffect(() => {
    loadHistory();
    setupSocket();
    return () => teardownSocket();
  }, [matchId]);

  const loadHistory = async () => {
    try {
      const { data } = await getChatHistory(matchId);
      setMessages(data.messages);
    } catch (err) {
      console.log('Chat history error:', err?.response?.data?.message);
    } finally {
      setLoading(false);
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
        // avoid duplicates
        if (prev.some((m) => String(m._id) === String(msg._id))) return prev;
        return [...prev, msg];
      });
      scrollToBottom();
    };

    const onUserTyping = ({ userId }) => {
      if (String(userId) !== String(myUserId)) setIsTyping(true);
    };

    const onUserStopTyping = ({ userId }) => {
      if (String(userId) !== String(myUserId)) setIsTyping(false);
    };

    socket.on('receive_message',  onReceiveMessage);
    socket.on('user_typing',      onUserTyping);
    socket.on('user_stop_typing', onUserStopTyping);

    // Mark messages as read when entering chat
    socket.emit('mark_read', { matchId });

    // Store handlers on ref for cleanup
    socketHandlersRef.current = { onReceiveMessage, onUserTyping, onUserStopTyping };
  };


  const teardownSocket = () => {
    const socket = getSocket();
    if (!socket) return;
    const { onReceiveMessage, onUserTyping, onUserStopTyping } = socketHandlersRef.current;
    if (onReceiveMessage)  socket.off('receive_message',  onReceiveMessage);
    if (onUserTyping)      socket.off('user_typing',      onUserTyping);
    if (onUserStopTyping)  socket.off('user_stop_typing', onUserStopTyping);
    clearTimeout(typingTimeoutRef.current);
  };

  const scrollToBottom = () => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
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
    const time  = new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Show date divider if first message or new day
    const showDate = index === 0 || !sameDay(messages[index - 1]?.createdAt, item.createdAt);

    return (
      <>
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
      </>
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
        {/* Message list */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => String(item._id)}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={scrollToBottom}
          showsVerticalScrollIndicator={false}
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
  messageList: { padding: 16, paddingBottom: 8 },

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
