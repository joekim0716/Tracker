import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase project behind accounts and friends. These values identify the
 * project and are meant to be public: what keeps data private is the security
 * rules in firebase/firestore.rules. Until this is filled in, the Friends tab
 * says accounts aren't set up yet.
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyAHShYyWlfjn6DCXqoAV2RDeoMFl_MiUQc',
  authDomain: 'tracker-77ec3.firebaseapp.com',
  projectId: 'tracker-77ec3',
  storageBucket: 'tracker-77ec3.firebasestorage.app',
  messagingSenderId: '388440321027',
  appId: '1:388440321027:web:c2b59913588b39da0e3236'
};

/** Local test builds point at the Firebase emulators instead (never in the published app). */
export const USE_EMULATOR = import.meta.env.VITE_FIREBASE_EMULATOR === '1';
export const EMULATOR_CONFIG: FirebaseOptions = { apiKey: 'demo-key', authDomain: 'demo-tracker.firebaseapp.com', projectId: 'demo-tracker', appId: 'demo' };

export const cloudConfig = () => (USE_EMULATOR ? EMULATOR_CONFIG : FIREBASE_CONFIG);
