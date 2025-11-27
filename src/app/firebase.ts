import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCyZKDVN722xhgZir6xZfBdLNak5JwuhSk",
  authDomain: "miredapp-e3065.firebaseapp.com",
  projectId: "miredapp-e3065",
  storageBucket: "miredapp-e3065.firebasestorage.app",
  messagingSenderId: "442181954460",
  appId: "1:442181954460:web:5f8b96a89b805f28cdb659",
  measurementId: "G-YT53PMLSBJ",
};

// inicializar app
export const app = initializeApp(firebaseConfig);

// auth
export const auth = getAuth(app);

// firestore
export const db = getFirestore(app);

// Debug: Check Firebase initialization
console.log("Firebase initialized:", {
  projectId: firebaseConfig.projectId,
  auth: !!auth,
  db: !!db
});
