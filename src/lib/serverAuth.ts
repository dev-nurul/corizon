import 'server-only';
import firebaseConfig from '../../firebase-applet-config.json';

export const SUPER_ADMINS = (process.env.NEXT_PUBLIC_SUPER_ADMINS || 'mujhahid@corizon24.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export interface StaffUser {
  uid: string;
  email: string;
  role: 'admin' | 'editor';
}

/**
 * Verifies a Firebase ID token with Google's Identity Toolkit and checks the
 * user is staff (super admin, or listed in the `admins` collection).
 */
export async function verifyStaff(req: Request): Promise<StaffUser | null> {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    const user = json.users?.[0];
    const email = String(user?.email || '').toLowerCase();
    if (!user || !email) return null;
    if (SUPER_ADMINS.includes(email)) return { uid: user.localId, email, role: 'admin' };

    // Read the admins/{email} doc as that user (rules allow self-read).
    const doc = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/admins/${encodeURIComponent(email)}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' },
    );
    if (!doc.ok) return null;
    const d = await doc.json();
    const role = d.fields?.role?.stringValue === 'admin' ? 'admin' : 'editor';
    return { uid: user.localId, email, role };
  } catch {
    return null;
  }
}
