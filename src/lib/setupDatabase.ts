import { db } from './firebase';
import { collection, addDoc, writeBatch, serverTimestamp, getDocs } from 'firebase/firestore';

// Sample data
const sampleAssistants = [
  {
    name: 'Adunni',
    specialty: 'Lagos Cultural Expert',
    emoji: '🏛️',
    bio: 'Native Lagosian with 8+ years experience. Specializes in authentic local experiences and hidden gems.'
  },
  {
    name: 'Chike',
    specialty: 'Adventure Guide',
    emoji: '🌅',
    bio: 'Adventure enthusiast with deep knowledge of Lagos hotspots and exciting activities.'
  },
  {
    name: 'Folake',
    specialty: 'Business District Expert',
    emoji: '🏢',
    bio: 'Corporate travel specialist, knows all the best spots in Victoria Island and Ikoyi.'
  }
];

const sampleGroups = [
  {
    name: 'Lagos Explorer Squad',
    region: 'island',
    currentMembers: 0,
    maxMembers: 20,
    tourMates: [],
    createdBy: 'system',
    createdAt: serverTimestamp()
  },
  {
    name: 'Weekend Warriors',
    region: 'lekki',
    currentMembers: 0,
    maxMembers: 20,
    tourMates: [],
    createdBy: 'system',
    createdAt: serverTimestamp()
  }
];

export async function setupDatabase() {
  try {
    console.log('Starting database setup...');

    // Clear existing data first
    console.log('Clearing existing data...');
    await clearDatabase();

    // Add assistants
    console.log('Adding assistants...');
    for (const assistant of sampleAssistants) {
      await addDoc(collection(db, 'assistants'), assistant);
    }

    // Add groups
    console.log('Adding groups...');
    for (const group of sampleGroups) {
      await addDoc(collection(db, 'groups'), group);
    }

    console.log('Database setup complete! Collections created:');
    console.log('- assistants');
    console.log('- groups (empty, ready for users)');
    console.log('Users collection will be created automatically when first user registers');
  } catch (error) {
    console.error('Error setting up database:', error);
    throw error;
  }
}

// Function to clear all existing data
async function clearDatabase() {
  try {
    const collections = ['users', 'groups', 'bookings', 'notifications'];
    
    for (const collectionName of collections) {
      const collectionRef = collection(db, collectionName);
      const querySnapshot = await getDocs(collectionRef);
      
      if (querySnapshot.size > 0) {
        console.log(`Clearing ${collectionName} collection (${querySnapshot.size} documents)...`);
        const batch = writeBatch(db);
        
        querySnapshot.docs.forEach((doc) => {
          batch.delete(doc.ref);
        });
        
        await batch.commit();
        console.log(`✅ Cleared ${collectionName} collection`);
      }
    }
    
    console.log('✅ Database cleared successfully');
  } catch (error) {
    console.error('Error clearing database:', error);
    throw error;
  }
}

// Run setup if this file is executed directly
if (require.main === module) {
  setupDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Setup failed:', error);
      process.exit(1);
    });
} 