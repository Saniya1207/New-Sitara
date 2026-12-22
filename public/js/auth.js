/**
 * Firebase Authentication helpers (single admin account, no sign-up).
 */
import {
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { auth, applyAuthPersistence } from './firebase.js';
import { setState } from './state.js';

export function watchAuth(callback) {
  return onAuthStateChanged(auth, (user) => {
    setState({ user });
    callback(user);
  });
}

export async function loginAdmin(email, password, rememberMe = true) {
  await applyAuthPersistence(rememberMe);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function logoutAdmin() {
  await signOut(auth);
}

export async function resetAdminPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function reauthAdmin(password) {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('Not signed in');
  const cred = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, cred);
}

export async function changeAdminPassword(currentPassword, newPassword) {
  await reauthAdmin(currentPassword);
  await updatePassword(auth.currentUser, newPassword);
}

/**
 * Friendly error message mapper for Firebase Auth errors.
 */
export function friendlyAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'No internet connection. Please check your network.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  return err?.message || 'Authentication failed.';
}
