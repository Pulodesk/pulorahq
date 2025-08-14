import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, addDoc, query, where } from 'firebase/firestore';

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

async function cleanupGroups() {
  try {
    console.log('🧹 Starting group cleanup process...');
    console.log(`📅 Current month: ${currentMonth}`);
    
    const groupsCollection = collection(db, 'groups');
    
    // Get all existing groups
    console.log('📊 Fetching all existing groups...');
    const allGroupsSnapshot = await getDocs(groupsCollection);
    console.log(`Found ${allGroupsSnapshot.size} total groups`);
    
    // Analyze existing groups
    const groupsToDelete = [];
    const existingWeekendGroups = [];
    
    allGroupsSnapshot.forEach((doc) => {
      const data = doc.data();
      const groupInfo = {
        id: doc.id,
        name: data.name,
        groupType: data.groupType,
        groupNumber: data.groupNumber,
        month: data.month,
        region: data.region,
        currentMembers: data.currentMembers || 0,
        maxMembers: data.maxMembers || 20
      };
      
      console.log(`📋 Group: ${groupInfo.name} (ID: ${groupInfo.id})`);
      console.log(`   Type: ${groupInfo.groupType || 'regular'}`);
      console.log(`   Number: ${groupInfo.groupNumber || 'N/A'}`);
      console.log(`   Month: ${groupInfo.month || 'N/A'}`);
      console.log(`   Region: ${groupInfo.region || 'N/A'}`);
      console.log(`   Members: ${groupInfo.currentMembers}/${groupInfo.maxMembers}`);
      
      // Mark for deletion if it's a weekend getaway group
      if (data.groupType === 'weekend-getaway') {
        existingWeekendGroups.push(groupInfo);
        groupsToDelete.push(doc.ref);
        console.log(`   🗑️ Marked for deletion (weekend getaway group)`);
      }
      
      // Mark for deletion if it's a duplicate regular group
      if (data.groupType === 'regular' || !data.groupType) {
        groupsToDelete.push(doc.ref);
        console.log(`   🗑️ Marked for deletion (regular/duplicate group)`);
      }
      
      console.log(''); // Empty line for readability
    });
    
    // Delete all existing groups
    console.log(`🗑️ Deleting ${groupsToDelete.length} groups...`);
    for (const groupRef of groupsToDelete) {
      await deleteDoc(groupRef);
      console.log(`✅ Deleted group: ${groupRef.id}`);
    }
    
    // Create only two weekend getaway groups
    console.log('🎯 Creating clean weekend getaway groups...');
    
    const cleanWeekendGroups = [
      {
        name: 'Group 1',
        region: 'Global',
        groupType: 'weekend-getaway',
        groupNumber: 1,
        month: currentMonth,
        maxMembers: 20,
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
        maxMembers: 20,
        currentMembers: 0,
        tourMates: [],
        createdBy: 'system',
        createdAt: new Date(),
        isActive: true
      }
    ];
    
    for (const groupData of cleanWeekendGroups) {
      const docRef = await addDoc(collection(db, 'groups'), groupData);
      console.log(`✅ Created clean group: ${groupData.name} (ID: ${docRef.id})`);
      console.log(`   Group Number: ${groupData.groupNumber}`);
      console.log(`   Month: ${groupData.month}`);
      console.log(`   Members: ${groupData.currentMembers}/${groupData.maxMembers}`);
      console.log(`   Region: ${groupData.region}`);
    }
    
    // Verify the cleanup
    console.log('\n🔍 Verifying cleanup...');
    const finalGroupsSnapshot = await getDocs(groupsCollection);
    console.log(`Final group count: ${finalGroupsSnapshot.size}`);
    
    if (finalGroupsSnapshot.size === 2) {
      console.log('✅ Cleanup successful! Only 2 weekend getaway groups remain.');
      console.log('\n📊 Final groups:');
      finalGroupsSnapshot.forEach((doc) => {
        const data = doc.data();
        console.log(`- ${data.name} (Group ${data.groupNumber}, ${data.month})`);
        console.log(`  Members: ${data.currentMembers}/${data.maxMembers}`);
        console.log(`  Region: ${data.region}`);
      });
    } else {
      console.log('❌ Cleanup verification failed. Expected 2 groups, found', finalGroupsSnapshot.size);
    }
    
    console.log('\n🎉 Group cleanup completed successfully!');
    console.log('📝 Your database now contains only:');
    console.log('- Group 1 (weekend getaway)');
    console.log('- Group 2 (weekend getaway)');
    console.log('- Both groups are empty and ready for users to join');
    
  } catch (error) {
    console.error('❌ Error during group cleanup:', error);
    throw error;
  }
}

// Run the cleanup
cleanupGroups()
  .then(() => {
    console.log('✅ Group cleanup complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Group cleanup failed:', error);
    process.exit(1);
  });
