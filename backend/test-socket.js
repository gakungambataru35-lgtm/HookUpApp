const { io } = require('../frontend/HookUpMobile/node_modules/socket.io-client');
const http = require('http');

async function testSocketChat() {
  // 1. Login to get token
  const loginRes = await new Promise((resolve) => {
    const req = http.request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.write(JSON.stringify({ email: 'test@hookup.com', password: 'Password123!' }));
    req.end();
  });

  const token = loginRes.token;
  const matchId = '6b0142e212f2860eaadb630b';

  console.log('⚡ Connecting WebSocket client with JWT auth...');
  const socket = io('http://localhost:5000', {
    auth: { token },
    transports: ['websocket'],
  });

  socket.on('connect', () => {
    console.log('✅ Connected to Socket.io server! Socket ID:', socket.id);

    // Join room
    socket.emit('join_room', { matchId });
    console.log(`💬 Joined chat room: ${matchId}`);

    // Send a live test message
    setTimeout(() => {
      console.log('📤 Sending test message: "Hey Jessica! Glad we matched 🔥"');
      socket.emit('send_message', {
        matchId,
        content: 'Hey Jessica! Glad we matched 🔥',
      });
    }, 500);
  });

  socket.on('receive_message', (msg) => {
    console.log('📥 Message received from broadcast:');
    console.log('   Sender:', msg.sender?.name);
    console.log('   Content:', msg.content);
    console.log('   Created At:', msg.createdAt);
    console.log('\n🎉 Real-Time WebSocket Chat Verification PASSED!\n');
    socket.disconnect();
    process.exit(0);
  });

  socket.on('connect_error', (err) => {
    console.error('Socket error:', err.message);
    process.exit(1);
  });
}

testSocketChat();
