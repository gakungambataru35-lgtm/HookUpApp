require('dotenv').config();
const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch (e) {
  console.warn('DNS override skipped:', e.message);
}
const express  = require('express');
const path     = require('path');
const http     = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors     = require('cors');
const jwt      = require('jsonwebtoken');

// Models
const User    = require('./models/User');
const Match   = require('./models/Match');
const Message = require('./models/Message');

// Routes
const authRoutes     = require('./routes/auth');
const profileRoutes  = require('./routes/profile');
const discoverRoutes = require('./routes/discover');
const chatRoutes     = require('./routes/chat');

const app    = express();
const server = http.createServer(app);

// ============ SOCKET.IO SETUP ============
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// ── Socket.io JWT middleware ──────────────────────────
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication error: no token'));

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findById(decoded.userId).select('-password');
    if (!user) return next(new Error('Authentication error: user not found'));

    socket.user = user; // attach user to socket
    next();
  } catch (err) {
    next(new Error('Authentication error: invalid token'));
  }
});

// ── Socket.io connection handler ─────────────────────
io.on('connection', (socket) => {
  console.log(`⚡ ${socket.user.name} connected [${socket.id}]`);

  // ── Join a match chat room ──────────────────────────
  socket.on('join_room', async ({ matchId }) => {
    try {
      // Verify user belongs to this match
      const match = await Match.findOne({ _id: matchId, users: socket.user._id });
      if (!match) return socket.emit('error', { message: 'Not part of this match' });

      socket.join(matchId);
      console.log(`💬 ${socket.user.name} joined room ${matchId}`);
    } catch (err) {
      console.error('join_room error:', err);
    }
  });

  // ── Send a message ──────────────────────────────────
  socket.on('send_message', async ({ matchId, content }) => {
    try {
      if (!content?.trim()) return;

      // Verify user belongs to this match
      const match = await Match.findOne({ _id: matchId, users: socket.user._id });
      if (!match) return socket.emit('error', { message: 'Not part of this match' });

      // Persist to DB
      const message = await Message.create({
        matchId,
        sender:  socket.user._id,
        content: content.trim(),
      });

      // Build payload
      const payload = {
        _id:       message._id,
        matchId,
        sender:    { _id: socket.user._id, name: socket.user.name },
        content:   message.content,
        createdAt: message.createdAt,
      };

      // Broadcast to everyone in room (including sender)
      io.to(matchId).emit('receive_message', payload);
    } catch (err) {
      console.error('send_message error:', err);
    }
  });

  // ── Typing indicators ───────────────────────────────
  socket.on('typing', ({ matchId }) => {
    socket.to(matchId).emit('user_typing', {
      userId: socket.user._id,
      name:   socket.user.name,
    });
  });

  socket.on('stop_typing', ({ matchId }) => {
    socket.to(matchId).emit('user_stop_typing', {
      userId: socket.user._id,
    });
  });

  // ── Mark messages as read ───────────────────────────
  socket.on('mark_read', async ({ matchId }) => {
    try {
      await Message.updateMany(
        { matchId, sender: { $ne: socket.user._id }, read: false },
        { $set: { read: true } }
      );
      socket.to(matchId).emit('messages_read', { userId: socket.user._id });
    } catch (err) {
      console.error('mark_read error:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`❌ ${socket.user.name} disconnected [${socket.id}]`);
  });
});

// ============ EXPRESS MIDDLEWARE ============
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ============ DATABASE ============
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas!'))
  .catch((err) => console.error('❌ MongoDB connection error:', err));

// ============ REST ROUTES ============
app.get('/', (req, res) => {
  res.json({ message: '🔥 HookUp App API is running!', version: '1.0.0' });
});

app.use('/api/auth',     authRoutes);
app.use('/api/profile',  profileRoutes);
app.use('/api/discover', discoverRoutes);
app.use('/api/chat',     chatRoutes);

// ============ 404 HANDLER ============
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.url} not found` });
});

// ============ GLOBAL ERROR HANDLER ============
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ message: 'Internal server error' });
});

// ============ START ============
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
