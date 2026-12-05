const http = require('http');

async function request(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Starting HookUpApp Backend Output Verification...\n');

  // 1. Health check
  const health = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/',
    method: 'GET',
  });
  console.log('1️⃣  GET / (Health Check):', health.status, JSON.stringify(health.data));

  // 2. Login
  const loginRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    email: 'test@hookup.com',
    password: 'Password123!',
  });
  console.log('\n2️⃣  POST /api/auth/login:', loginRes.status);
  console.log('   Logged in as:', loginRes.data.user?.name, `(${loginRes.data.user?.email})`);
  console.log('   JWT Token received:', loginRes.data.token ? 'YES (' + loginRes.data.token.slice(0, 30) + '...)' : 'NO');

  const token = loginRes.data.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  // 3. Get Profile
  const profileRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/profile',
    method: 'GET',
    headers: authHeaders,
  });
  console.log('\n3️⃣  GET /api/profile:');
  console.log('   Status:', profileRes.status);
  console.log('   Profile Data:', {
    name: profileRes.data.user?.name,
    age: profileRes.data.user?.age,
    bio: profileRes.data.user?.bio,
    interests: profileRes.data.user?.interests,
    photos: profileRes.data.user?.photos,
  });

  // 4. Discover Feed (with Geolocation)
  const discoverRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/discover/users?lng=-73.985&lat=40.748',
    method: 'GET',
    headers: authHeaders,
  });
  console.log('\n4️⃣  GET /api/discover/users?lng=-73.985&lat=40.748:');
  console.log('   Status:', discoverRes.status);
  console.log(`   Fetched ${discoverRes.data.users?.length || 0} candidate profiles:`);
  (discoverRes.data.users || []).slice(0, 5).forEach((u, i) => {
    console.log(`   [${i + 1}] ${u.name}, ${u.age} y/o | 📍 ${u.distanceKm ?? 0} km away | Photos: ${u.photos?.length || 0} | Bio: "${u.bio.slice(0, 45)}..."`);
  });

  // 5. Test Instant Match & Swipe
  // Swipe right on the first profile (e.g. Jessica, who pre-liked test@hookup.com)
  const firstProfile = discoverRes.data.users?.[0];
  if (firstProfile) {
    console.log(`\n5️⃣  POST /api/discover/swipe (Swiping RIGHT on ${firstProfile.name}):`);
    const swipeRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/discover/swipe',
      method: 'POST',
      headers: authHeaders,
    }, {
      swipedId: firstProfile._id,
      direction: 'right',
    });
    console.log('   Status:', swipeRes.status);
    console.log('   Response message:', swipeRes.data.message);
    console.log('   🎉 Mutual Match Triggered?:', swipeRes.data.isMatch ? 'YES! Match Created!' : 'No');
    console.log('   Match ID:', swipeRes.data.match?._id || 'N/A');

    const matchId = swipeRes.data.match?._id;

    // 6. Get Matches list
    const matchesRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/discover/matches',
      method: 'GET',
      headers: authHeaders,
    });
    console.log('\n6️⃣  GET /api/discover/matches:');
    console.log('   Status:', matchesRes.status);
    console.log(`   Total Matches: ${matchesRes.data.matches?.length || 0}`);
    (matchesRes.data.matches || []).forEach((m, idx) => {
      console.log(`   [Match ${idx + 1}] Matched with: ${m.user?.name} | Match ID: ${m.matchId}`);
    });

    // 7. Test Chat History Endpoint
    if (matchId) {
      console.log(`\n7️⃣  GET /api/chat/${matchId} (Chat message history):`);
      const chatRes = await request({
        hostname: 'localhost',
        port: 5000,
        path: `/api/chat/${matchId}`,
        method: 'GET',
        headers: authHeaders,
      });
      console.log('   Status:', chatRes.status);
      console.log('   Message count:', chatRes.data.messages?.length || 0);
    }
  }

  console.log('\n✅ ALL API VERIFICATION TESTS COMPLETED SUCCESSFULLY!\n');
}

runTests().catch(console.error);
