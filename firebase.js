// ==========================================================================
// CONFIGURACIÓN E INICIALIZACIÓN MODULAR DE FIREBASE (MediPink)
// ==========================================================================

// Importamos los módulos SDK necesarios de la CDN oficial de Firebase para uso nativo en navegador
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    signOut, 
    sendPasswordResetEmail, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    doc, 
    updateDoc, 
    deleteDoc, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import { 
    getStorage, 
    ref, 
    uploadBytes, 
    getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

// Configuración oficial de tu aplicación MediPink
const firebaseConfig = {
  apiKey: "AIzaSyAKXiKjZPJ0L-etCZVGLkXEO7Q1u7LSvnc",
  authDomain: "medipink-f2ed3.firebaseapp.com",
  projectId: "medipink-f2ed3",
  storageBucket: "medipink-f2ed3.firebasestorage.app",
  messagingSenderId: "703029671688",
  appId: "1:703029671688:web:77e9352d00ce144c2d1ebd",
  measurementId: "G-KL3XJ7HVQ7"
};

// Inicializamos la aplicación de Firebase
const app = initializeApp(firebaseConfig);

// Inicializamos los servicios específicos requeridos
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// Forzar idioma en español para correos automáticos de recuperación
auth.languageCode = 'es';

// Exportación unificada de recursos para el script principal
export {
    auth,
    db,
    storage,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    sendPasswordResetEmail,
    onAuthStateChanged,
    collection,
    addDoc,
    getDocs,
    doc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    ref,
    uploadBytes,
    getDownloadURL
};