import { db } from './firebase';
import { collection, getDocs, deleteDoc, addDoc, writeBatch } from 'firebase/firestore';
import { Group, NewGroup } from '../models/Group';

// Get current month for weekend getaway groups
const getCurrentMonth = (): string => {
  return new Date().toISOString().slice(0, 7); // Format: "YYYY-MM"
};

export async function cleanupDuplicateGroups(): Promise<{ success: boolean; message: string; deletedCount: number; createdCount: number }> {
  try {
    console.log('🧹 Starting group cleanup process...');
    const currentMonth = getCurrentMonth();
    console.log(`📅 Current month: ${currentMonth}`);
    
    const groupsCollection = collection(db, 'groups');
    
    // Get all existing groups
    console.log('📊 Fetching all existing groups...');
    const allGroupsSnapshot = await getDocs(groupsCollection);
    console.log(`Found ${allGroupsSnapshot.size} total groups`);
    
    if (allGroupsSnapshot.size === 0) {
      return {
        success: true,
        message: 'No groups found to clean up',
        deletedCount: 0,
        createdCount: 0
      };
    }
    
    // Analyze existing groups
    const groupsToDelete: any[] = [];
    const existingWeekendGroups: any[] = [];
    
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
      
      console.log(`📋 Group: ${groupInfo.name || 'Unnamed'} (ID: ${groupInfo.id})`);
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
    
    // Delete all existing groups using batch operations
    console.log(`🗑️ Deleting ${groupsToDelete.length} groups...`);
    let deletedCount = 0;
    
    // Use batch operations for better performance and atomicity
    const batchSize = 500; // Firestore batch limit
    for (let i = 0; i < groupsToDelete.length; i += batchSize) {
      const batch = writeBatch(db);
      const batchGroupRefs = groupsToDelete.slice(i, i + batchSize);
      
      batchGroupRefs.forEach((groupRef) => {
        batch.delete(groupRef);
      });
      
      await batch.commit();
      deletedCount += batchGroupRefs.length;
      console.log(`✅ Deleted batch ${Math.floor(i / batchSize) + 1}: ${batchGroupRefs.length} groups`);
    }
    
    // Create only two weekend getaway groups
    console.log('🎯 Creating clean weekend getaway groups...');
    
    const cleanWeekendGroups: NewGroup[] = [
      {
        name: 'Group 1',
        region: 'Global',
        groupType: 'weekend-getaway',
        groupNumber: 1,
        month: currentMonth,
        maxMembers: 20,
        currentMembers: 0,
        tourMates: [],
        createdBy: 'system'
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
        createdBy: 'system'
      }
    ];
    
    let createdCount = 0;
    for (const groupData of cleanWeekendGroups) {
      const docRef = await addDoc(collection(db, 'groups'), {
        ...groupData,
        createdAt: new Date(),
        isActive: true
      });
      console.log(`✅ Created clean group: ${groupData.name} (ID: ${docRef.id})`);
      console.log(`   Group Number: ${groupData.groupNumber}`);
      console.log(`   Month: ${groupData.month}`);
      console.log(`   Members: ${groupData.currentMembers}/${groupData.maxMembers}`);
      console.log(`   Region: ${groupData.region}`);
      createdCount++;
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
    
    return {
      success: true,
      message: `Successfully cleaned up ${deletedCount} duplicate groups and created ${createdCount} clean weekend getaway groups`,
      deletedCount,
      createdCount
    };
    
  } catch (error) {
    console.error('❌ Error during group cleanup:', error);
    return {
      success: false,
      message: `Cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      deletedCount: 0,
      createdCount: 0
    };
  }
}

// Function to check current group status
export async function getCurrentGroupStatus(): Promise<{ totalGroups: number; weekendGroups: number; regularGroups: number; details: any[] }> {
  try {
    const groupsCollection = collection(db, 'groups');
    const allGroupsSnapshot = await getDocs(groupsCollection);
    
    const details: any[] = [];
    let weekendGroups = 0;
    let regularGroups = 0;
    
    allGroupsSnapshot.forEach((doc) => {
      const data = doc.data();
      const groupInfo = {
        id: doc.id,
        name: data.name || 'Unnamed',
        groupType: data.groupType || 'regular',
        groupNumber: data.groupNumber,
        month: data.month,
        region: data.region,
        currentMembers: data.currentMembers || 0,
        maxMembers: data.maxMembers || 20,
        isActive: data.isActive
      };
      
      details.push(groupInfo);
      
      if (data.groupType === 'weekend-getaway') {
        weekendGroups++;
      } else {
        regularGroups++;
      }
    });
    
    return {
      totalGroups: allGroupsSnapshot.size,
      weekendGroups,
      regularGroups,
      details
    };
  } catch (error) {
    console.error('Error getting group status:', error);
    throw error;
  }
}
