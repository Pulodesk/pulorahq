# Firebase Setup Guide for Pulora Chatbot

## Table of Contents
- [Firebase Project Setup](#firebase-project-setup)
- [Firestore Database Structure](#firestore-database-structure)
- [Security Rules](#security-rules)
- [Sample Data](#sample-data)

## Firebase Project Setup

1. **Enable Firestore Database**
   - Go to Firebase Console
   - Select "Pulora" project
   - Navigate to "Firestore Database"
   - Click "Create Database"
   - Start in production mode
   - Choose the closest location to your users

2. **Enable Analytics**
   - Navigate to "Analytics" in Firebase Console
   - Follow the setup wizard if not already enabled

## Firestore Database Structure

### Collections and Documents

```
pulora-34d39 (database)
│
├── users (collection)
│   └── {userId} (document)
│       ├── name (string)
│       ├── email (string)
│       ├── preferences (map)
│       │   ├── language (string)
│       │   └── currency (string)
│       ├── travelHistory (array)
│       │   └── {trip object}
│       │       ├── destination (string)
│       │       ├── dates (map)
│       │       │   ├── start (timestamp)
│       │       │   └── end (timestamp)
│       │       └── type (string)
│       └── createdAt (timestamp)
│
├── groups (collection)
│   └── {groupId} (document)
│       ├── name (string)
│       ├── members (array)
│       │   └── {userId} (string)
│       ├── preferences (map)
│       │   ├── destination (string)
│       │   └── budget (number)
│       └── createdAt (timestamp)
│
└── conversations (collection)
    └── {conversationId} (document)
        ├── userId (string)
        ├── messages (array)
        │   └── {message object}
        │       ├── text (string)
        │       ├── sender (string)
        │       ├── timestamp (timestamp)
        │       └── type (string)
        └── createdAt (timestamp)
```

## Security Rules

Add these rules to your Firestore database:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection rules
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Groups collection rules
    match /groups/{groupId} {
      allow read: if request.auth != null && 
        request.auth.uid in resource.data.members;
      allow write: if request.auth != null;
    }
    
    // Conversations collection rules
    match /conversations/{conversationId} {
      allow read, write: if request.auth != null && 
        request.auth.uid == resource.data.userId;
    }
  }
}
```

## Sample Data

### User Document Sample

```javascript
{
  "id": "user123",
  "name": "John Doe",
  "email": "john@example.com",
  "preferences": {
    "language": "en",
    "currency": "USD"
  },
  "travelHistory": [
    {
      "destination": "Paris, France",
      "dates": {
        "start": "2024-03-15T00:00:00Z",
        "end": "2024-03-22T00:00:00Z"
      },
      "type": "leisure"
    }
  ],
  "createdAt": "2024-03-10T12:00:00Z"
}
```

### Group Document Sample

```javascript
{
  "id": "group456",
  "name": "Europe Summer Trip 2024",
  "members": ["user123", "user456"],
  "preferences": {
    "destination": "Europe",
    "budget": 5000
  },
  "createdAt": "2024-03-10T12:00:00Z"
}
```

### Conversation Document Sample

```javascript
{
  "id": "conv789",
  "userId": "user123",
  "messages": [
    {
      "text": "I want to plan a trip to Paris",
      "sender": "user",
      "timestamp": "2024-03-10T12:01:00Z",
      "type": "text"
    },
    {
      "text": "Great choice! When would you like to visit Paris?",
      "sender": "bot",
      "timestamp": "2024-03-10T12:01:01Z",
      "type": "text"
    }
  ],
  "createdAt": "2024-03-10T12:01:00Z"
}
```

## Important Notes

1. **Timestamps**: Always use Firebase server timestamps when creating documents:
   ```javascript
   createdAt: firebase.firestore.FieldValue.serverTimestamp()
   ```

2. **References**: When referencing other documents, use proper Firestore references:
   ```javascript
   userRef: db.collection('users').doc(userId)
   ```

3. **Batch Operations**: For operations that update multiple documents, use batch writes:
   ```javascript
   const batch = db.batch();
   // Add your operations
   await batch.commit();
   ```

4. **Indexes**: You might need to create the following indexes:
   - Collection: `groups`
     - Fields: `members` (ARRAY_CONTAINS) and `createdAt` (DESCENDING)
   - Collection: `conversations`
     - Fields: `userId` (ASCENDING) and `createdAt` (DESCENDING)

## Next Steps

1. Create the necessary indexes in Firebase Console
2. Test the security rules in the Firebase Console Rules Playground
3. Add error handling in your application for various Firebase operations
4. Set up Firebase Authentication if not already configured
5. Consider implementing Firebase Cloud Functions for complex operations 