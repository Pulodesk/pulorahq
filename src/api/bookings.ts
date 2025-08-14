import { db } from '../lib/firebase';
import { 
  collection, 
  addDoc,
  serverTimestamp,
  DocumentData
} from 'firebase/firestore';

export interface Booking {
  userId: string;
  package: any;
  assistant?: any;
  region?: string;
  places?: string[];
  workplaceAddress?: string;
  itinerary?: string;
  groupType?: string;
  groupMembers?: string;
  selectedGroup?: any;
  createdAt?: any;
  status?: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export async function createBooking(bookingData: Omit<Booking, 'createdAt' | 'status'>): Promise<string> {
  try {
    const bookingsRef = collection(db, 'bookings');
    
    // Filter out undefined values to avoid Firebase errors
    const cleanBookingData = Object.fromEntries(
      Object.entries(bookingData).filter(([_, value]) => value !== undefined)
    );
    
    const docRef = await addDoc(bookingsRef, {
      ...cleanBookingData,
      createdAt: serverTimestamp(),
      status: 'pending'
    });
    
    return docRef.id;
  } catch (error) {
    console.error('Error creating booking:', error);
    throw error;
  }
} 