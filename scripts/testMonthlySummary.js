import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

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

async function testWeekendGetawayGroups() {
  try {
    console.log('🔍 Testing weekend getaway groups query...');
    
    const currentMonth = new Date().toISOString().slice(0, 7); // Format: "YYYY-MM"
    console.log(`📅 Current month: ${currentMonth}`);
    
    const groupsCollection = collection(db, 'groups');
    
    // First, let's see all groups
    console.log('\n📊 All groups in database:');
    const allGroupsSnapshot = await getDocs(groupsCollection);
    allGroupsSnapshot.forEach((doc) => {
      const data = doc.data();
      console.log(`- ${doc.id}: ${data.name} (${data.groupType || 'regular'}) - ${data.month || 'N/A'}`);
    });
    
    // Now let's query for weekend getaway groups
    console.log('\n🎯 Querying for weekend getaway groups...');
    const q = query(
      groupsCollection,
      where('groupType', '==', 'weekend-getaway'),
      where('month', '==', currentMonth)
    );
    
    const querySnapshot = await getDocs(q);
    console.log(`📊 Weekend getaway groups found: ${querySnapshot.size}`);
    
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      console.log(`✅ Group: ${data.name} (${data.groupNumber}) - ${data.currentMembers}/${data.maxMembers} members`);
    });
    
  } catch (error) {
    console.error('❌ Error testing weekend getaway groups:', error);
  }
}

// Run the test
testWeekendGetawayGroups()
  .then(() => {
    console.log('✅ Test completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }); 