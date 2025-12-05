import { db } from '../lib/firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  getDoc,
  serverTimestamp 
} from 'firebase/firestore';

export interface UserData {
  id?: string;
  name: string;
  email: string;
  phone: string;
  selectedPackage?: {
    id: string;
    name: string;
    price: string;
    description?: string;
  };
  selectedAssistant?: {
    id: string;
    name: string;
    specialty: string;
    bio: string;
  };
  selectedRegion?: string;
  selectedPlaces?: string[];
  itinerary?: string;
  workplaceAddress?: string;
  groupType?: string;
  groupMembers?: string;
  selectedGroup?: {
    id?: string;
    name: string;
    currentMembers?: number;
    maxMembers?: number;
    tourMates?: string[];
    region?: string;
    createdAt?: Date;
    createdBy?: string;
    groupType?: "weekend-getaway";
    groupNumber?: number;
    month?: string;
    isActive?: boolean;
  };
  createdAt?: any;
  updatedAt?: any;
}

const API_URL = 'http://localhost:5000/api';

export async function createUser(userData: Omit<UserData, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    const userRef = doc(db, 'users', userData.email);
    await setDoc(userRef, {
      ...userData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    const userSnap = await getDoc(userRef);
    return { id: userSnap.id, ...userSnap.data() } as UserData;
  } catch (error) {
    console.error('Error creating user:', error);
    throw error;
  }
}

export async function updateUser(email: string, updateData: Partial<Omit<UserData, 'id' | 'email' | 'createdAt' | 'updatedAt'>>) {
  try {
    const userRef = doc(db, 'users', email);
    
    // Check if user exists first
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
      // User doesn't exist, create it with the update data
      await setDoc(userRef, {
        email,
        ...updateData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      // User exists, update it
      await updateDoc(userRef, {
        ...updateData,
        updatedAt: serverTimestamp()
      });
    }
    
    const updatedUserSnap = await getDoc(userRef);
    return { id: updatedUserSnap.id, ...updatedUserSnap.data() } as UserData;
  } catch (error) {
    console.error('Error updating user:', error);
    throw error;
  }
}

export async function getUserByEmail(email: string): Promise<UserData | null> {
  try {
    const userRef = doc(db, 'users', email);
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
      return null;
    }
    
    return { id: userSnap.id, ...userSnap.data() } as UserData;
  } catch (error) {
    console.error('Error fetching user:', error);
    throw error;
  }
} 