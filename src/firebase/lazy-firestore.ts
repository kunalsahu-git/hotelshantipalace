/**
 * Loads Firebase on demand, for pages that only touch Firestore on a user action
 * (e.g. submitting the contact form). Keeps the Firebase SDK out of the initial bundle.
 * Mirrors the init logic in `initializeFirebase()` but skips Auth.
 */
export async function loadFirestore() {
  const [{ initializeApp, getApps, getApp }, firestoreModule, { firebaseConfig }] = await Promise.all([
    import('firebase/app'),
    import('firebase/firestore'),
    import('@/firebase/config'),
  ]);

  let app;
  if (getApps().length) {
    app = getApp();
  } else {
    try {
      // App Hosting injects the config automatically in production.
      app = initializeApp();
    } catch {
      app = initializeApp(firebaseConfig);
    }
  }

  return { firestore: firestoreModule.getFirestore(app), ...firestoreModule };
}

/** Starts downloading the SDK in the background (call on first user interaction). */
export function preloadFirestore() {
  void loadFirestore().catch(() => {});
}
