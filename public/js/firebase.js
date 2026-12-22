/**
 * Firebase Web SDK setup (pinned exact version 11.0.2, cached by service worker).
 * Uses modern persistentLocalCache API for offline support.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

// Replace these public identifiers from Firebase Console > Project settings
export const firebaseConfig = {
  apiKey: 'AIzaSyDz0l25HBgpPwpx6bZCbV2XfcF8zVINHf4',
  authDomain: 'new-sitara-e2669.firebaseapp.com',
  projectId: 'new-sitara-e2669',
  appId: '1:366047773828:web:3659e614798e8390412ed1',
};

export function isFirebaseConfigured() {
  return (
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith('PUT_') &&
    firebaseConfig.appId &&
    !firebaseConfig.appId.startsWith('PUT_')
  );
}

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});

export async function applyAuthPersistence(rememberMe = true) {
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  );
}
