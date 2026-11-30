// Firebase web config, read from environment variables (set in .env locally and
// in Vercel → Settings → Environment Variables for production).
//
// These NEXT_PUBLIC_ values are the standard Firebase *web* config: they are sent
// to every visitor's browser by design and are not secrets — data is protected by
// firestore.rules. The real secret (the Admin service account) is
// FIREBASE_SERVICE_ACCOUNT_BASE64 and is never exposed to the browser.
//
// Each variable must be referenced literally (process.env.NEXT_PUBLIC_X) so
// Next.js can inline it into the client bundle at build time.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  ...(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ? { measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID } : {}),
};

const missing = (['apiKey', 'projectId', 'appId'] as const).filter((k) => !firebaseConfig[k]);
if (missing.length) {
  // Loud, early, and explains the fix — instead of obscure Firestore errors later.
  console.error(
    `[firebase] Missing env vars for: ${missing.join(', ')}. ` +
      'Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID (see .env.example).',
  );
}

export default firebaseConfig;
