import { db } from '../lib/firebase';
import { collection, addDoc, getDocs, query, where, DocumentData, doc, updateDoc, getDoc, orderBy, limit, arrayUnion } from 'firebase/firestore';
import { Group, NewGroup } from '../models/Group';
import { checkAndNotifyGroupFull } from './notifications';

export async function createGroup(group: NewGroup): Promise<string> {
  try {
    const groupsCollection = collection(db, 'groups');
    const docRef = await addDoc(groupsCollection, {
      ...group,
      createdAt: new Date()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating group:', error);
    throw error;
  }
}

export async function getGroupsByUserId(userId: string): Promise<Group[]> {
  try {
    const groupsCollection = collection(db, 'groups');
    const q = query(groupsCollection, where('tourMates', 'array-contains', userId));
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => {
      const data = doc.data() as DocumentData;
      return {
        ...data,
        id: doc.id,
        createdAt: data.createdAt?.toDate() || new Date()
      } as Group;
    });
  } catch (error) {
    console.error('Error getting groups:', error);
    throw error;
  }
}

export async function getGroupsByDestination(destination: string): Promise<Group[]> {
  try {
    const groupsCollection = collection(db, 'groups');
    const q = query(groupsCollection, where('region', '==', destination));
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => {
      const data = doc.data() as DocumentData;
      return {
        ...data,
        id: doc.id,
        createdAt: data.createdAt?.toDate() || new Date()
      } as Group;
    });
  } catch (error) {
    console.error('Error getting groups by destination:', error);
    throw error;
  }
}

export async function getGroupsByRegion(region: string): Promise<Group[]> {
  try {
    const groupsCollection = collection(db, 'groups');
    const q = query(groupsCollection, where('region', '==', region));
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => {
      const data = doc.data() as DocumentData;
      return {
        ...data,
        id: doc.id,
        createdAt: data.createdAt?.toDate() || new Date()
      } as Group;
    });
  } catch (error) {
    console.error('Error fetching groups:', error);
    throw error;
  }
}

// New function to get weekend getaway groups for a specific month (global, not region-specific)
export async function getWeekendGetawayGroups(): Promise<Group[]> {
  try {
    console.log('🔍 Fetching weekend getaway groups...');
    
    const groupsCollection = collection(db, 'groups');
    
    // First, get all weekend getaway groups to find the most recent month
    const allWeekendGroupsQuery = query(
      groupsCollection,
      where('groupType', '==', 'weekend-getaway')
    );
    
    const allGroupsSnapshot = await getDocs(allWeekendGroupsQuery);
    console.log('📊 All weekend getaway groups found:', allGroupsSnapshot.size, 'documents');
    
    if (allGroupsSnapshot.size === 0) {
      console.log('📭 No weekend getaway groups found');
      return [];
    }
    
    // Find the most recent month
    const months = new Set<string>();
    allGroupsSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.month) {
        months.add(data.month);
      }
    });
    
    const sortedMonths = Array.from(months).sort().reverse(); // Most recent first
    const mostRecentMonth = sortedMonths[0];
    console.log('📅 Available months:', Array.from(months).sort());
    console.log('🎯 Most recent month:', mostRecentMonth);
    
    // Now get groups for the most recent month
    const q = query(
      groupsCollection,
      where('groupType', '==', 'weekend-getaway'),
      where('month', '==', mostRecentMonth)
    );
    
    const querySnapshot = await getDocs(q);
    console.log('📊 Raw query results for month', mostRecentMonth, ':', querySnapshot.size, 'documents');
    
    const groups: Group[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      console.log('📋 Group data:', data);
      
      // Handle createdAt field properly - it might be a Firestore Timestamp or Date
      let createdAt: Date;
      if (data.createdAt) {
        if (data.createdAt.toDate) {
          // Firestore Timestamp
          createdAt = data.createdAt.toDate();
        } else if (data.createdAt instanceof Date) {
          // Already a Date object
          createdAt = data.createdAt;
        } else {
          // Fallback to current date
          createdAt = new Date();
        }
      } else {
        createdAt = new Date();
      }
      
      groups.push({
        id: doc.id,
        name: data.name || 'Unnamed Group',
        region: data.region || 'Global',
        groupType: data.groupType || 'weekend-getaway',
        groupNumber: data.groupNumber || 0,
        month: data.month || mostRecentMonth,
        currentMembers: data.currentMembers || 0,
        maxMembers: data.maxMembers || 20,
        tourMates: data.tourMates || [],
        createdBy: data.createdBy || 'system',
        createdAt: createdAt,
        isActive: data.isActive !== false
      });
    });
    
    // Filter active groups and sort by group number
    const activeGroups = groups
      .filter(group => group.isActive !== false)
      .sort((a, b) => (a.groupNumber || 0) - (b.groupNumber || 0));
    
    console.log('✅ Final filtered groups for month', mostRecentMonth, ':', activeGroups.length, 'groups');
    console.log('📋 Groups details:', activeGroups.map(g => ({
      id: g.id,
      name: g.name,
      groupNumber: g.groupNumber,
      currentMembers: g.currentMembers,
      maxMembers: g.maxMembers,
      isActive: g.isActive,
      month: g.month
    })));
    
    return activeGroups;
    
  } catch (error) {
    console.error('❌ Error fetching weekend getaway groups:', error);
    throw error;
  }
}

// Helper function to check if a user email exists in a group
async function checkUserInGroupByEmail(groupId: string, userEmail: string): Promise<boolean> {
  try {
    const groupRef = doc(db, 'groups', groupId);
    const groupDoc = await getDoc(groupRef);
    
    if (!groupDoc.exists()) {
      return false;
    }
    
    const groupData = groupDoc.data();
    
    // For now, we'll implement a basic check
    // In the future, you might want to store user emails in a separate field
    // or create a more sophisticated user tracking system
    
    // Check if the user email is associated with any member in the group
    // This is a simplified implementation - you can enhance it based on your needs
    if (groupData.tourMates && Array.isArray(groupData.tourMates)) {
      // For now, we'll return false to allow joining
      // You can implement more sophisticated email checking here
      return false;
    }
    
    return false;
  } catch (error) {
    console.error('Error checking user in group by email:', error);
    return false;
  }
}

// New function to create a weekend getaway group
export async function createWeekendGetawayGroup(region: string, createdBy: string, groupName: string): Promise<string> {
  try {
    const currentMonth = new Date().toISOString().slice(0, 7); // Format: "YYYY-MM"
    
    // Check existing groups for this month (global, not region-specific)
    const existingGroups = await getWeekendGetawayGroups();
    
    if (existingGroups.length >= 2) {
      throw new Error('Maximum 2 groups per month already exist');
    }
    
    // Determine group number (1 or 2) based on existing groups
    const groupNumber = existingGroups.length + 1;
    
    // Use the provided group name (should be "Group 1" or "Group 2")
    const finalGroupName = groupName || `Group ${groupNumber}`;
    
    const newGroup: NewGroup = {
      name: finalGroupName,
      currentMembers: 1,
      maxMembers: 20,
      tourMates: [createdBy],
      region: region, // Store the region where the group was created, but it's available to all
      createdBy: createdBy,
      groupType: 'weekend-getaway',
      groupNumber: groupNumber,
      month: currentMonth,
      isActive: true
    };
    
    return await createGroup(newGroup);
  } catch (error) {
    console.error('Error creating weekend getaway group:', error);
    throw error;
  }
}

export async function joinGroup(groupId: string, userName: string, userEmail?: string): Promise<{ success: boolean; message: string; updatedGroup?: any }> {
  try {
    console.log(`👥 Attempting to join group ${groupId} with user: ${userName} (email: ${userEmail})`);
    
    const groupRef = doc(db, 'groups', groupId);
    const groupDoc = await getDoc(groupRef);
    
    if (!groupDoc.exists()) {
      return { success: false, message: 'Group not found' };
    }
    
    const groupData = groupDoc.data();
    
    // Check if group is active
    if (!groupData.isActive) {
      return { success: false, message: 'This group is no longer active' };
    }
    
    // Check if user is already a member (by name)
    if (groupData.tourMates.includes(userName)) {
      return { success: false, message: 'You are already a member of this group' };
    }
    
    // Check if user email is already in any weekend getaway group for this month
    if (userEmail) {
      const currentMonth = new Date().toISOString().slice(0, 7);
      const allGroups = await getWeekendGetawayGroups();
      
      for (const group of allGroups) {
        if (group.tourMates && group.tourMates.length > 0) {
          // Check if this email is already in any group
          const userExists = await checkUserInGroupByEmail(group.id!, userEmail);
          if (userExists) {
            return { success: false, message: 'You are already a member of another weekend getaway group this month. You can only join one group per month.' };
          }
        }
      }
    }
    
    // Check if group is full
    if (groupData.currentMembers >= groupData.maxMembers) {
      return { success: false, message: 'This group is already full' };
    }
    
    // Add user to group
    const updatedMembers = groupData.currentMembers + 1;
    const updatedTourMates = [...groupData.tourMates, userName];
    
    await updateDoc(groupRef, {
      currentMembers: updatedMembers,
      tourMates: updatedTourMates
    });
    
    console.log(`✅ User ${userName} successfully joined group ${groupId}`);
    
    // Check if group is now full and notify admin
    const updatedGroupData = {
      ...groupData,
      currentMembers: updatedMembers,
      tourMates: updatedTourMates
    };
    
    const isFull = await checkAndNotifyGroupFull(updatedGroupData);
    
    return {
      success: true,
      message: `Successfully joined ${groupData.name}! You are member #${updatedMembers}`,
      updatedGroup: updatedGroupData
    };
    
  } catch (error) {
    console.error('❌ Error joining group:', error);
    return { success: false, message: 'Failed to join group. Please try again.' };
  }
} 