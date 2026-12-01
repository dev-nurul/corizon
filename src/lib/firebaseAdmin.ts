// Server-only Firebase Admin SDK, initialised from FIREBASE_SERVICE_ACCOUNT_BASE64.
import 'server-only';
import admin from 'firebase-admin';

export function getAdmin(): typeof admin | null {
  if (admin.apps.length) return admin;
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (!b64) return null;
  try {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(Buffer.from(b64, 'base64').toString('utf8'))) });
    return admin;
  } catch (e) {
    console.error('[firebase-admin] invalid FIREBASE_SERVICE_ACCOUNT_BASE64', e);
    return null;
  }
}
