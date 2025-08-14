import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, setDoc, doc, getDocs, deleteDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB0Ng3m0F3e434GjWpVAvg-PQGJ177N7bQ",
  authDomain: "pulora-34d39.firebaseapp.com",
  projectId: "pulora-34d39",
  storageBucket: "pulora-34d39.firebasestorage.app",
  messagingSenderId: "431081594105",
  appId: "1:431081594105:web:41722129de18c0af95d628",
  measurementId: "G-882CWPGCC0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Get current month for weekend getaway groups
const currentMonth = new Date().toISOString().slice(0, 7); // Format: "YYYY-MM"

// Function to clear existing weekend getaway groups
async function clearWeekendGetawayGroups() {
  try {
    console.log('🧹 Clearing existing weekend getaway groups...');
    const groupsCollection = collection(db, 'groups');
    const querySnapshot = await getDocs(groupsCollection);
    
    let deletedCount = 0;
    for (const doc of querySnapshot.docs) {
      const data = doc.data();
      if (data.groupType === 'weekend-getaway') {
        await deleteDoc(doc.ref);
        deletedCount++;
        console.log(`🗑️ Deleted group: ${data.name}`);
      }
    }
    
    console.log(`✅ Cleared ${deletedCount} existing weekend getaway groups`);
  } catch (error) {
    console.error('❌ Error clearing weekend getaway groups:', error);
  }
}

// Sample data for initialization - No hardcoded users or bookings

const sampleGroups = [
  {
    name: 'Lagos Explorer Squad',
    region: 'Mainland',
    groupType: 'regular',
    maxMembers: 20,
    currentMembers: 0,
    tourMates: [],
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  },
  {
    name: 'Weekend Warriors',
    region: 'Island',
    groupType: 'regular',
    maxMembers: 20,
    currentMembers: 0,
    tourMates: [],
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  },
  {
    name: 'Mainland Adventurers',
    region: 'Mainland',
    groupType: 'regular',
    maxMembers: 20,
    currentMembers: 0,
    tourMates: [],
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  }
];

// Global weekend getaway groups for current month (empty to start)
const weekendGetawayGroups = [
  {
    name: 'Group 1',
    region: 'Global', // Global groups available to all regions
    groupType: 'weekend-getaway',
    groupNumber: 1,
    month: currentMonth,
    maxMembers: 20,
    currentMembers: 0, // Start empty
    tourMates: [], // Empty array
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  },
  {
    name: 'Group 2',
    region: 'Global', // Global groups available to all regions
    groupType: 'weekend-getaway',
    groupNumber: 2,
    month: currentMonth,
    maxMembers: 20,
    currentMembers: 0, // Start empty
    tourMates: [], // Empty array
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  }
];

const sampleAssistants = [
  {
    id: "adunni",
    name: "Adunni",
    specialty: "Lagos Cultural Expert",
    bio: "Native Lagosian with 8+ years experience. Specializes in authentic local experiences and hidden gems.",
    emoji: "🏛️",
    createdAt: new Date()
  },
  {
    id: "chike",
    name: "Chike",
    specialty: "Adventure & Recreation Specialist",
    bio: "Outdoor enthusiast who knows all the best recreational spots. Perfect for active travelers.",
    emoji: "🏃‍♂️",
    createdAt: new Date()
  },
  {
    id: "fatima",
    name: "Fatima",
    specialty: "Business & Corporate Travel",
    bio: "Corporate travel expert handling executive bookings and business logistics seamlessly.",
    emoji: "💼",
    createdAt: new Date()
  },
  {
    id: "emeka",
    name: "Emeka",
    specialty: "Group Travel Coordinator",
    bio: "Specializes in group dynamics and ensuring everyone has an amazing shared experience.",
    emoji: "👥",
    createdAt: new Date()
  }
];

const sampleBookingRequests = [
  {
    user: {
      name: "Test User",
      email: "test@example.com",
      phone: "+2348012345678",
    },
    package: {
      id: "lagos-24h",
      name: "Experience Lagos in 24 Hours",
      price: "₦100,000"
    },
    region: "island",
    places: ["Silverbird Galleria", "Escape Room 33", "GET Arena", "Landmark Beach"],
    itinerary: "Visit top attractions and enjoy local cuisine.",
    workplaceAddress: null,
    groupType: null,
    groupMembers: null,
    selectedGroup: null,
    assistant: {
      id: "adunni",
      name: "Adunni",
      specialty: "Lagos Cultural Expert",
      bio: "Native Lagosian with 8+ years experience. Specializes in authentic local experiences and hidden gems.",
      emoji: "🏛️"
    },
    whatsappMessage: "🚀 *NEW PULORA BOOKING REQUEST*\n\n👤 *Customer Details:*\n• Name: Test User\n• Email: test@example.com\n• Phone: +2348012345678\n\n• 📦 Package: Experience Lagos in 24 Hours\n• 💰 Price: ₦100,000\n• 📍 Region: Island (VI & Ikoyi)\n• 🏛️ Selected Places: Silverbird Galleria, Escape Room 33, GET Arena, Landmark Beach\n• 🤝 Preferred Assistant: Adunni - Lagos Cultural Expert\n\n📅 *Booking Timestamp:* December 15, 2024, 02:30 PM\n\n🎯 *Next Steps:*\nPlease help complete payment and confirm this booking!\n\n---\n*This booking was created via Pulora's automated chatbot system*",
    whatsappUrl: "https://wa.me/2347079132182?text=...",
    timestamp: new Date().toISOString(),
    createdAt: new Date()
  }
];

async function initializeDatabase() {
  try {
    console.log('🚀 Starting database initialization...');
    console.log(`📅 Current month for weekend getaway groups: ${currentMonth}`);

    // Clear existing weekend getaway groups
    await clearWeekendGetawayGroups();

    // Users and bookings collections will be created automatically when users register
    console.log('📝 Users and bookings collections will be created automatically');

    // Create groups collection with sample data
    console.log('👥 Creating groups collection...');
    for (const groupData of sampleGroups) {
      await addDoc(collection(db, 'groups'), groupData);
      const groupType = groupData.groupType || 'regular';
      const groupInfo = groupType === 'weekend-getaway' 
        ? ` (${groupData.groupType}, Group ${groupData.groupNumber}, ${groupData.month})`
        : '';
      console.log(`✅ Created group: ${groupData.name}${groupInfo}`);
    }
    
    // Create weekend getaway groups
    console.log('🎯 Creating weekend getaway groups...');
    for (const groupData of weekendGetawayGroups) {
      await addDoc(collection(db, 'groups'), groupData);
      console.log(`✅ Created weekend getaway group: ${groupData.name} (Group ${groupData.groupNumber}, ${groupData.month}, ${groupData.currentMembers}/${groupData.maxMembers} members)`);
    }

    // Create assistants collection with sample data
    console.log('🤝 Creating assistants collection...');
    for (const assistantData of sampleAssistants) {
      const assistantRef = doc(db, 'assistants', assistantData.id);
      await setDoc(assistantRef, assistantData);
      console.log(`✅ Created assistant: ${assistantData.name}`);
    }

    // Create bookingRequests collection with sample data
    console.log('🗃️ Creating bookingRequests collection...');
    for (const bookingRequest of sampleBookingRequests) {
      await addDoc(collection(db, 'bookingRequests'), bookingRequest);
      console.log(`✅ Created bookingRequest for: ${bookingRequest.user.email}`);
    }

    console.log('🎉 Database initialization completed successfully!');
    console.log('\n📊 Collections created:');
    console.log('- users (will be created automatically when users register)');
    console.log('- bookings (will be created automatically when users book)');
    console.log('- groups (with regular and weekend getaway groups)');
    console.log('- assistants (with sample assistants)');
    console.log('- bookingRequests (with sample booking requests)');
    
    console.log('\n🎯 Weekend Getaway Groups created (Global - available to all regions):');
    console.log(`- Group 1 (0/20 members) - ready for users to join`);
    console.log(`- Group 2 (0/20 members) - ready for users to join`);
    console.log(`- All regions can join these groups`);
    console.log('\n📝 Note: Groups start empty and will be filled by real users');

  } catch (error) {
    console.error('❌ Error initializing database:', error);
    throw error;
  }
}

// Run the initialization
initializeDatabase()
  .then(() => {
    console.log('✅ Database setup complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  }); 