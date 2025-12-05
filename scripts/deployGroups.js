import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, deleteDoc } from 'firebase/firestore';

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

// Function to clear ALL existing groups first
async function clearAllGroups() {
  try {
    console.log('🧹 Clearing ALL existing groups...');
    const groupsCollection = collection(db, 'groups');
    const querySnapshot = await getDocs(groupsCollection);
    
    let deletedCount = 0;
    for (const doc of querySnapshot.docs) {
      await deleteDoc(doc.ref);
      deletedCount++;
      console.log(`🗑️ Deleted group: ${doc.data().name || 'Unnamed'}`);
    }
    
    console.log(`✅ Cleared ${deletedCount} existing groups`);
  } catch (error) {
    console.error('❌ Error clearing groups:', error);
  }
}

// Create ONLY the two weekend getaway groups
const weekendGetawayGroups = [
  {
    name: 'Group 1',
    region: 'Global',
    groupType: 'weekend-getaway',
    groupNumber: 1,
    month: currentMonth,
    maxMembers: 16,
    currentMembers: 0,
    tourMates: [],
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  },
  {
    name: 'Group 2',
    region: 'Global',
    groupType: 'weekend-getaway',
    groupNumber: 2,
    month: currentMonth,
    maxMembers: 16,
    currentMembers: 0,
    tourMates: [],
    createdBy: 'system',
    createdAt: new Date(),
    isActive: true
  }
];

async function deployGroups() {
  try {
    console.log('🚀 Starting group deployment...');
    console.log(`📅 Current month: ${currentMonth}`);

    // Clear all existing groups first
    await clearAllGroups();

    // Create ONLY the two weekend getaway groups
    console.log('🎯 Creating weekend getaway groups...');
    for (const groupData of weekendGetawayGroups) {
      await addDoc(collection(db, 'groups'), groupData);
      console.log(`✅ Created group: ${groupData.name} (Group ${groupData.groupNumber}, ${groupData.month})`);
      console.log(`   Members: ${groupData.currentMembers}/${groupData.maxMembers}`);
      console.log(`   Region: ${groupData.region}`);
      console.log(`   Type: ${groupData.groupType}`);
    }

    // Verify the deployment
    console.log('\n🔍 Verifying deployment...');
    const finalGroupsSnapshot = await getDocs(collection(db, 'groups'));
    console.log(`Final group count: ${finalGroupsSnapshot.size}`);

    if (finalGroupsSnapshot.size === 2) {
      console.log('✅ Deployment successful! Only 2 weekend getaway groups exist.');
      console.log('\n📊 Final groups:');
      finalGroupsSnapshot.forEach((doc) => {
        const data = doc.data();
        console.log(`- ${data.name} (Group ${data.groupNumber}, ${data.month})`);
        console.log(`  Members: ${data.currentMembers}/${data.maxMembers}`);
        console.log(`  Region: ${data.region}`);
      });
    } else {
      console.log('❌ Deployment verification failed. Expected 2 groups, found', finalGroupsSnapshot.size);
    }

    console.log('\n🎉 Group deployment completed successfully!');
    console.log('📝 Your database now contains only:');
    console.log('- Group 1 (weekend getaway)');
    console.log('- Group 2 (weekend getaway)');
    console.log('- Both groups are empty and ready for users to join');

  } catch (error) {
    console.error('❌ Error during group deployment:', error);
    throw error;
  }
}

// Run the deployment
deployGroups()
  .then(() => {
    console.log('✅ Groups deployed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Group deployment failed:', error);
    process.exit(1);
  });
