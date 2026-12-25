// Import the functions you need from the SDKs you need
import { initializeApp } from 'firebase/app';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

// Your web app's Firebase configuration
// For Firebase JS SDK v9 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyD7UX-cTWYYzR7ILdZYHg2FgXnhTeyrFF8",
  authDomain: "rogue-tracker.firebaseapp.com",
  projectId: "rogue-tracker",
  storageBucket: "rogue-tracker.firebasestorage.app",
  messagingSenderId: "724317204749",
  appId: "1:724317204749:web:9f0ccaebaf54c0e4a3c044",
  measurementId: "G-BB2M5JBVNS"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore com cache persistente (IndexedDB): os dados aparecem
// instantaneamente nas visitas seguintes e só as alterações vêm do servidor.
// Firebase Auth não é usado, por isso não é importado (poupa ~100 KB).
const createDb = () => {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch (error) {
    console.warn('Cache persistente indisponível, a usar memória:', error);
    return getFirestore(app);
  }
};

export const db = createDb();

export default app;
