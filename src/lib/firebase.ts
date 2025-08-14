import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics, logEvent, setUserProperties, setUserId } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: "AIzaSyB0Ng3m0F3e434GjWpVAvg-PQGJ177N7bQ",
  authDomain: "pulora-34d39.firebaseapp.com",
  projectId: "pulora-34d39",
  storageBucket: "pulora-34d39.firebasestorage.app",
  messagingSenderId: "431081594105",
  appId: "1:431081594105:web:41722129de18c0af95d628",
  measurementId: "G-882CWPGCC0"
};

let app;
try {
  app = initializeApp(firebaseConfig);
  console.log('✅ Firebase Core initialized successfully');
} catch (error) {
  console.error('❌ Firebase Core initialization failed:', error);
  throw error; // Re-throw as this is critical
}

// Initialize Firestore with error handling
let db;
try {
  db = getFirestore(app);
  console.log('✅ Firestore initialized successfully');
} catch (error) {
  console.error('❌ Firestore initialization failed:', error);
  throw error; // Re-throw as this is critical
}

// Initialize Analytics (only in browser environment with error handling)
let analytics = null;
let analyticsEnabled = false;

if (typeof window !== 'undefined') {
  try {
    analytics = getAnalytics(app);
    analyticsEnabled = true;
    console.log('✅ Firebase Analytics initialized successfully');
  } catch (error) {
    console.warn('⚠️ Firebase Analytics initialization failed:', error);
    if (error instanceof Error) {
      console.warn('Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
    }
    console.log('📝 Analytics tracking will be disabled. This won\'t affect the app functionality.');
    analyticsEnabled = false;
  }
}

// Analytics helper functions with error handling
export const trackEvent = (eventName: string, parameters?: any) => {
  if (!analytics || !analyticsEnabled) {
    console.log(`📊 Analytics Event (disabled): ${eventName}`, parameters);
    return;
  }
  
  try {
    logEvent(analytics, eventName, parameters);
    console.log(`📊 Analytics Event tracked: ${eventName}`, parameters);
  } catch (error) {
    console.warn(`❌ Failed to track event ${eventName}:`, error);
    if (error instanceof Error) {
      console.warn('Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
    }
  }
};

export const trackUserProperties = (properties: any) => {
  if (!analytics || !analyticsEnabled) {
    console.log('👤 User Properties (disabled):', properties);
    return;
  }

  try {
    setUserProperties(analytics, properties);
    console.log('👤 User Properties Set:', properties);
  } catch (error) {
    console.warn('❌ Failed to set user properties:', error);
    if (error instanceof Error) {
      console.warn('Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
    }
  }
};

export const trackUserId = (userId: string) => {
  if (!analytics || !analyticsEnabled) {
    console.log('🆔 User ID (disabled):', userId);
    return;
  }

  try {
    setUserId(analytics, userId);
    console.log('🆔 User ID Set:', userId);
  } catch (error) {
    console.warn('❌ Failed to set user ID:', error);
    if (error instanceof Error) {
      console.warn('Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
    }
  }
};

export { db, analytics }; 