import { NextResponse } from 'next/server';
import { verifyStaff } from '../../../src/lib/serverAuth';
import { getAdmin } from '../../../src/lib/firebaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * Admin-only user management that needs the Admin SDK:
 *   { action: 'create', email, name, role, password? }  → login + admin entry (password optional)
 *   { action: 'setPassword', email, password }          → set a staff member's password
 * Passwords are never logged or returned.
 */
export async function POST(req: Request) {
  const caller = await verifyStaff(req);
  if (!caller) return bad('লগইন সেশন শেষ — আবার লগইন করুন।', 401);
  if (caller.role !== 'admin') return bad('শুধু অ্যাডমিন এটি করতে পারেন।', 403);

  const admin = getAdmin();
  if (!admin) return bad('সার্ভারে FIREBASE_SERVICE_ACCOUNT_BASE64 সেট করা নেই (Vercel → Environment Variables)।', 500);

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return bad('Invalid request');
  }
  const email = String(body.email || '').trim().toLowerCase();
  const password = body.password ? String(body.password) : '';
  if (!EMAIL.test(email)) return bad('সঠিক ইমেইল দিন।');
  if (password && password.length < 8) return bad('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');

  const db = admin.firestore();
  try {
    if (body.action === 'create') {
      const role = body.role === 'admin' ? 'admin' : 'editor';
      const name = String(body.name || '').trim().slice(0, 100);
      let created = false;
      let user;
      try {
        user = await admin.auth().getUserByEmail(email);
        if (password) await admin.auth().updateUser(user.uid, { password });
      } catch (e: any) {
        if (e?.code !== 'auth/user-not-found') throw e;
        user = await admin.auth().createUser({ email, displayName: name || undefined, ...(password ? { password } : {}) });
        created = true;
      }
      await db.doc(`admins/${email}`).set({ role, name, addedAt: admin.firestore.Timestamp.now(), addedBy: caller.email }, { merge: true });
      return NextResponse.json({ ok: true, created, hasPassword: !!password || !!user.passwordHash });
    }

    if (body.action === 'setPassword') {
      if (!password) return bad('নতুন পাসওয়ার্ড দিন।');
      // Only for people on the editorial team, never arbitrary accounts.
      const isStaff = (await db.doc(`admins/${email}`).get()).exists;
      if (!isStaff) return bad('এই ইমেইলটি সম্পাদকীয় দলের তালিকায় নেই।', 404);
      const user = await admin.auth().getUserByEmail(email).catch(() => null);
      if (user) await admin.auth().updateUser(user.uid, { password });
      else await admin.auth().createUser({ email, password });
      // Sign the user out everywhere so the old password stops working immediately.
      if (user) await admin.auth().revokeRefreshTokens(user.uid);
      return NextResponse.json({ ok: true });
    }

    return bad('Unknown action');
  } catch (e: any) {
    const code = String(e?.code || '');
    if (code.includes('invalid-password')) return bad('পাসওয়ার্ডটি গ্রহণযোগ্য নয় (কমপক্ষে ৮ অক্ষর)।');
    console.error('[admin-users]', code, e?.message);
    return bad('কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।', 500);
  }
}
