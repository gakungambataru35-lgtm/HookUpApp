require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
const mongoose = require('mongoose');
const User = require('./models/User');
const Swipe = require('./models/Swipe');
const Match = require('./models/Match');
const Message = require('./models/Message');

const SEED_USERS = [
  {
    name: 'Jessica',
    email: 'jessica@hookup.com',
    password: 'Password123!',
    age: 23,
    gender: 'female',
    bio: 'Coffee addict ☕, amateur photographer 📸 and weekend hiker 🌲. Always down for good conversation and tacos!',
    interests: ['☕ Coffee', '📸 Photography', '🏔️ Hiking', '🎵 Music'],
    photos: ['https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.985130, 40.748817] }, // NYC
  },
  {
    name: 'Alex',
    email: 'alex@hookup.com',
    password: 'Password123!',
    age: 26,
    gender: 'male',
    bio: 'Software engineer by day, guitarist by night 🎸. Looking for someone who appreciates dry humor and spontaneous trips.',
    interests: ['🎵 Music', '🎮 Gaming', '🍳 Cooking', '✈️ Travel'],
    photos: ['https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.986000, 40.750000] },
  },
  {
    name: 'Sophia',
    email: 'sophia@hookup.com',
    password: 'Password123!',
    age: 24,
    gender: 'female',
    bio: 'Dog mom 🐾, yoga enthusiast 🧘. Let us find the best rooftop sunsets and secret cocktail lounges in the city 🍸.',
    interests: ['🐾 Pets', '🧘 Yoga', '✈️ Travel', '🍷 Wine'],
    photos: ['https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.981000, 40.752000] },
  },
  {
    name: 'Marcus',
    email: 'marcus@hookup.com',
    password: 'Password123!',
    age: 27,
    gender: 'male',
    bio: 'Fitness coach 💪, movie buff 🎬, always down for late-night drives or beach bonfires 🔥.',
    interests: ['💪 Fitness', '🎬 Movies', '✈️ Travel', '⚽ Sports'],
    photos: ['https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.990000, 40.745000] },
  },
  {
    name: 'Chloe',
    email: 'chloe@hookup.com',
    password: 'Password123!',
    age: 22,
    gender: 'female',
    bio: 'Art history major 🎨, vinyl collector 🎶. Tell me your top 3 albums and I will tell you your future 🔮.',
    interests: ['🎨 Art', '🎵 Music', '🍷 Wine', '📚 Reading'],
    photos: ['https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.983000, 40.749000] },
  },
  {
    name: 'David',
    email: 'david@hookup.com',
    password: 'Password123!',
    age: 28,
    gender: 'male',
    bio: 'Culinary student 🍳, surfer on holidays 🏄. Looking for good energy and someone to test new pasta recipes on.',
    interests: ['🍳 Cooking', '🏄 Surfing', '☕ Coffee', '🐾 Pets'],
    photos: ['https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.978000, 40.751000] },
  },
  {
    name: 'Maya',
    email: 'maya@hookup.com',
    password: 'Password123!',
    age: 25,
    gender: 'female',
    bio: 'Bookworm by afternoon 📚, salsa dancer by night 💃. Will beat you at karaoke every single time 🎤.',
    interests: ['📚 Reading', '💃 Dancing', '🎤 Karaoke', '🎬 Movies'],
    photos: ['https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.987000, 40.746000] },
  },
  {
    name: 'Liam',
    email: 'liam@hookup.com',
    password: 'Password123!',
    age: 25,
    gender: 'male',
    bio: 'Rock climbing 🧗, gaming 🎮, always looking for a player 2 to conquer coop games or climbing walls with.',
    interests: ['🧗 Climbing', '🎮 Gaming', '⚽ Sports', '🎵 Music'],
    photos: ['https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.982000, 40.747000] },
  },
  {
    name: 'Elena',
    email: 'elena@hookup.com',
    password: 'Password123!',
    age: 26,
    gender: 'female',
    bio: 'Architect 🏛️. Obsessed with espresso, indie films, and rooftop discussions about life.',
    interests: ['🎵 Music', '🎬 Movies', '☕ Coffee', '🎨 Art'],
    photos: ['https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.984000, 40.753000] },
  },
  {
    name: 'Lucas',
    email: 'lucas@hookup.com',
    password: 'Password123!',
    age: 29,
    gender: 'male',
    bio: 'Always scouting out the city finest hidden gems 🍕. Theatre enthusiast, wine explorer 🍷.',
    interests: ['🍳 Cooking', '🎭 Theatre', '🍷 Wine', '✈️ Travel'],
    photos: ['https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=800&q=80'],
    location: { type: 'Point', coordinates: [-73.989000, 40.748000] },
  },
];

async function seedDatabase() {
  try {
    console.log('Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected!');

    // 1. Create or ensure test user exists
    let testUser = await User.findOne({ email: 'test@hookup.com' });
    if (!testUser) {
      testUser = new User({
        name: 'Mark Tester',
        email: 'test@hookup.com',
        password: 'Password123!',
        age: 25,
        gender: 'male',
        bio: 'Ready to test HookUpApp 🔥',
        interests: ['🎵 Music', '☕ Coffee', '🎮 Gaming'],
        photos: ['https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=800&q=80'],
      });
      await testUser.save();
      console.log('👤 Created default test user: test@hookup.com (password: Password123!)');
    } else {
      console.log('👤 Default test user already exists: test@hookup.com');
    }

    // 2. Insert or update seed users
    const createdSeedUsers = [];
    for (const data of SEED_USERS) {
      let user = await User.findOne({ email: data.email });
      if (!user) {
        user = new User(data);
        await user.save();
        console.log(`✨ Added: ${data.name}`);
      } else {
        // Update photos and info
        Object.assign(user, data);
        await user.save();
        console.log(`🔄 Updated: ${data.name}`);
      }
      createdSeedUsers.push(user);
    }

    // 3. Make some seed users pre-like testUser so swiping right on them guarantees an instant match!
    const preLikers = createdSeedUsers.slice(0, 4); // First 4 users (Jessica, Alex, Sophia, Marcus)
    for (const liker of preLikers) {
      await Swipe.findOneAndUpdate(
        { swiper: liker._id, swiped: testUser._id },
        { direction: 'right' },
        { upsert: true, returnDocument: 'after' }
      );
      console.log(`💚 ${liker.name} pre-liked test@hookup.com (ready for instant match!)`);
    }

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('----------------------------------------------------');
    console.log('Default login account:');
    console.log('Email:    test@hookup.com');
    console.log('Password: Password123!');
    console.log('Swipe right on Jessica, Alex, Sophia, or Marcus for an instant match & chat test!');
    console.log('----------------------------------------------------');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  }
}

seedDatabase();
