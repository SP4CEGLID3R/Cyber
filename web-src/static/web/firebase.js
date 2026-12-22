// Inicjalizacja Firebase (SDK zapisany lokalnie w /static/vendor/firebase — działa też offline).
import { initializeApp } from '../vendor/firebase/firebase-app.js';
import {
  GoogleAuthProvider, browserLocalPersistence, connectAuthEmulator, getAuth, onAuthStateChanged,
  setPersistence, signInWithPopup, signOut,
} from '../vendor/firebase/firebase-auth.js';
import * as fs from '../vendor/firebase/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

// Emulator tylko na tym komputerze i tylko na żądanie (?emu=1) — na stronie publicznej nigdy.
export const EMULATOR = ['localhost', '127.0.0.1'].includes(location.hostname)
  && new URLSearchParams(location.search).has('emu');

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Ta sama trwała kopia lokalna w emulatorze i na produkcji — inaczej testy nie sprawdzałyby pracy offline.
export const db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });

if (EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export { fs };

export async function login() {
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export const logout = () => signOut(auth);
export const onUser = (fn) => onAuthStateChanged(auth, fn);

// Czy konto jest na liście dozwolonych (dokument allow/{uid} dodany ręcznie w konsoli Firebase).
export async function isAllowed(uid) {
  const snap = await fs.getDoc(fs.doc(db, 'allow', uid));
  return snap.exists();
}
