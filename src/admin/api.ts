'use client';

import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, writeBatch, query, orderBy, limit,
  onSnapshot, Timestamp, deleteField, arrayUnion, arrayRemove, increment,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import type { Ad, AdminUser, CategoryDef, MediaItem, NewsArticle, Reporter, SiteSettings, StaticPage } from '../types';
import { normalizeAd, normalizeArticle, normalizeCategories, normalizeSettings, toMs } from '../lib/normalize';

export { deleteField, arrayUnion, arrayRemove, increment };

export const SUPER_ADMINS = (process.env.NEXT_PUBLIC_SUPER_ADMINS || 'mujhahid@corizon24.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// ── Article (de)serialisation ────────────────────────────────────────────────
const TS_FIELDS = ['publishedAt', 'createdAt', 'updatedAt'] as const;

export function articleToDoc(a: Partial<NewsArticle>): Record<string, any> {
  const out: Record<string, any> = { ...a };
  delete out.id;
  for (const f of TS_FIELDS) {
    if (typeof out[f] === 'number') out[f] = Timestamp.fromMillis(out[f]);
  }
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

export function subscribeArticles(max: number, cb: (list: NewsArticle[]) => void, onErr: (e: Error) => void) {
  const q = query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(max));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => normalizeArticle(d.id, d.data()))),
    (e) => onErr(e),
  );
}

export async function getArticle(id: string): Promise<NewsArticle | null> {
  const s = await getDoc(doc(db, 'news', id));
  return s.exists() ? normalizeArticle(s.id, s.data()) : null;
}

export async function saveArticle(a: NewsArticle | (Omit<NewsArticle, 'id'> & { id?: string })): Promise<string> {
  const now = Date.now();
  const data = articleToDoc({ ...a, updatedAt: now });
  if (a.id) {
    await setDoc(doc(db, 'news', a.id), data, { merge: true });
    return a.id;
  }
  const ref = await addDoc(collection(db, 'news'), { ...data, createdAt: Timestamp.fromMillis(now) });
  return ref.id;
}

/** Applies the same patch to many articles in chunked batches (Firestore max 500 ops). */
export async function bulkUpdateArticles(ids: string[], patch: Partial<NewsArticle> | ((id: string) => Record<string, any>)) {
  const now = Timestamp.now();
  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 450)) {
      const p = typeof patch === 'function' ? patch(id) : articleToDoc(patch);
      batch.update(doc(db, 'news', id), { ...p, updatedAt: now });
    }
    await batch.commit();
  }
}

/** Saves different patches per article in one go (spreadsheet mode). */
export async function bulkPatchArticles(patches: Record<string, Partial<NewsArticle>>) {
  const ids = Object.keys(patches);
  const now = Timestamp.now();
  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 450)) batch.update(doc(db, 'news', id), { ...articleToDoc(patches[id]), updatedAt: now });
    await batch.commit();
  }
}

export async function bulkDelete(collectionName: string, ids: string[]) {
  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 450)) batch.delete(doc(db, collectionName, id));
    await batch.commit();
  }
}

// ── Settings / categories ────────────────────────────────────────────────────
export function subscribeSettings(cb: (s: SiteSettings) => void) {
  return onSnapshot(doc(db, 'siteSettings', 'global'), (s) => cb(normalizeSettings(s.exists() ? s.data() : null)), () => cb(normalizeSettings(null)));
}

export async function saveSettings(patch: Partial<SiteSettings>) {
  const clean: Record<string, any> = { ...patch, updatedAt: Timestamp.now() };
  for (const k of Object.keys(clean)) if (clean[k] === undefined) delete clean[k];
  await setDoc(doc(db, 'siteSettings', 'global'), clean, { merge: true });
}

export function subscribeCategories(cb: (c: CategoryDef[]) => void) {
  return onSnapshot(doc(db, 'siteSettings', 'categories'), (s) => cb(normalizeCategories(s.exists() ? s.data().items : null)), () => cb(normalizeCategories(null)));
}

export async function saveCategories(items: CategoryDef[]) {
  await setDoc(doc(db, 'siteSettings', 'categories'), {
    items: items.map((c, i) => ({ ...c, order: i + 1, description: c.description || '' })),
    updatedAt: Timestamp.now(),
  });
}

// ── Ads ──────────────────────────────────────────────────────────────────────
export function subscribeAds(cb: (a: Ad[]) => void, onErr?: (e: Error) => void) {
  return onSnapshot(collection(db, 'ads'), (s) => cb(s.docs.map((d) => normalizeAd(d.id, d.data())).sort((a, b) => a.slot.localeCompare(b.slot) || b.priority - a.priority)), (e) => onErr?.(e));
}

export async function saveAd(ad: Partial<Ad> & { id?: string }) {
  const data: Record<string, any> = { ...ad, updatedAt: Timestamp.now() };
  delete data.id;
  data.startAt = ad.startAt ? Timestamp.fromMillis(ad.startAt) : null;
  data.endAt = ad.endAt ? Timestamp.fromMillis(ad.endAt) : null;
  if (ad.id) {
    await setDoc(doc(db, 'ads', ad.id), data, { merge: true });
    return ad.id;
  }
  const ref = await addDoc(collection(db, 'ads'), { clicks: 0, ...data });
  return ref.id;
}

export async function bulkUpdateAds(ids: string[], patch: Partial<Ad>) {
  const batch = writeBatch(db);
  ids.forEach((id) => batch.update(doc(db, 'ads', id), { ...patch, updatedAt: Timestamp.now() }));
  await batch.commit();
}

// ── Reporters ────────────────────────────────────────────────────────────────
export function subscribeReporters(cb: (r: Reporter[]) => void) {
  return onSnapshot(collection(db, 'reporters'), (s) =>
    cb(
      s.docs
        .map((d) => {
          const x = d.data();
          return {
            id: d.id,
            name: String(x.name || ''),
            designation: String(x.designation || ''),
            photoUrl: String(x.photoUrl || ''),
            bio: String(x.bio || ''),
            email: String(x.email || ''),
            active: x.active !== false,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'bn')),
    ),
  () => cb([]));
}

export async function saveReporter(r: Reporter) {
  const { id, ...data } = r;
  if (id) await setDoc(doc(db, 'reporters', id), data, { merge: true });
  else await addDoc(collection(db, 'reporters'), data);
}

// ── Pages ────────────────────────────────────────────────────────────────────
export function subscribePages(cb: (p: StaticPage[]) => void) {
  return onSnapshot(collection(db, 'pages'), (s) =>
    cb(
      s.docs
        .map((d) => {
          const x = d.data();
          return { slug: d.id, title: String(x.title || ''), content: String(x.content || ''), showInFooter: x.showInFooter !== false, order: Number(x.order) || 0, updatedAt: toMs(x.updatedAt) };
        })
        .sort((a, b) => a.order - b.order),
    ),
  () => cb([]));
}

export async function savePage(p: StaticPage, oldSlug?: string) {
  const { slug, ...data } = p;
  await setDoc(doc(db, 'pages', slug), { ...data, updatedAt: Timestamp.now() });
  if (oldSlug && oldSlug !== slug) await deleteDoc(doc(db, 'pages', oldSlug));
}

// ── Media ────────────────────────────────────────────────────────────────────
export function subscribeMedia(cb: (m: MediaItem[]) => void) {
  const q = query(collection(db, 'media'), orderBy('createdAt', 'desc'), limit(300));
  return onSnapshot(q, (s) =>
    cb(
      s.docs.map((d) => {
        const x = d.data();
        return { id: d.id, url: x.url, type: x.type, name: x.name || '', width: x.width || 0, height: x.height || 0, bytes: x.bytes || 0, createdAt: toMs(x.createdAt) };
      }),
    ),
  () => cb([]));
}

// ── Users ────────────────────────────────────────────────────────────────────
export function subscribeAdmins(cb: (u: AdminUser[]) => void) {
  return onSnapshot(collection(db, 'admins'), (s) =>
    cb(s.docs.map((d) => ({ email: d.id, role: d.data().role === 'admin' ? 'admin' : 'editor', name: d.data().name || '', addedAt: toMs(d.data().addedAt) }))),
  () => cb([]));
}

export async function saveAdmin(u: { email: string; role: 'admin' | 'editor'; name: string }) {
  await setDoc(doc(db, 'admins', u.email.trim().toLowerCase()), { role: u.role, name: u.name, addedAt: Timestamp.now() }, { merge: true });
}

export async function removeAdmin(email: string) {
  await deleteDoc(doc(db, 'admins', email));
}

export async function getStaffRole(email: string): Promise<'admin' | 'editor' | null> {
  const e = email.toLowerCase();
  if (SUPER_ADMINS.includes(e)) return 'admin';
  try {
    const s = await getDoc(doc(db, 'admins', e));
    if (!s.exists()) return null;
    return s.data().role === 'admin' ? 'admin' : 'editor';
  } catch {
    return null;
  }
}

// ── Cache revalidation ──────────────────────────────────────────────────────
export async function revalidate(scope: 'news' | 'site' | 'all' = 'all') {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return false;
    const r = await fetch('/api/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ scope }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

// ── Uploads (Cloudinary, signed server-side) ────────────────────────────────
export interface UploadResult {
  url: string;
  type: 'image' | 'video' | 'gif';
  width: number;
  height: number;
  bytes: number;
}

export async function uploadFile(file: File, onProgress?: (pct: number) => void): Promise<UploadResult> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('লগইন সেশন শেষ হয়েছে, আবার লগইন করুন।');
  const max = file.type.startsWith('video/') ? 100 : 15;
  if (file.size > max * 1024 * 1024) throw new Error(`ফাইল খুব বড় (সর্বোচ্চ ${max}MB)।`);

  const sigRes = await fetch('/api/upload-signature', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const sig = await sigRes.json();
  if (!sigRes.ok) throw new Error(sig.error || 'আপলোড অনুমোদন পাওয়া যায়নি');

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  const json: any = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const j = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(j);
        else reject(new Error(j.error?.message || 'আপলোড ব্যর্থ হয়েছে'));
      } catch {
        reject(new Error('আপলোড ব্যর্থ হয়েছে'));
      }
    };
    xhr.onerror = () => reject(new Error('নেটওয়ার্ক সমস্যা — আপলোড হয়নি'));
    xhr.send(form);
  });

  const type: UploadResult['type'] = json.resource_type === 'video' ? 'video' : json.format === 'gif' ? 'gif' : 'image';
  const result = { url: json.secure_url as string, type, width: json.width || 0, height: json.height || 0, bytes: json.bytes || 0 };
  addDoc(collection(db, 'media'), { ...result, name: file.name, createdAt: Timestamp.now() }).catch(() => {});
  return result;
}

// ── Backup ───────────────────────────────────────────────────────────────────
export async function exportCollection(name: string) {
  const s = await getDocs(collection(db, name));
  return s.docs.map((d) => {
    const data = d.data();
    const out: Record<string, any> = { __id: d.id };
    for (const [k, v] of Object.entries(data)) out[k] = v instanceof Timestamp ? { __ts: v.toMillis() } : v;
    return out;
  });
}

export async function importCollection(name: string, rows: Record<string, any>[]) {
  for (let i = 0; i < rows.length; i += 400) {
    const batch = writeBatch(db);
    for (const r of rows.slice(i, i + 400)) {
      const { __id, ...rest } = r;
      const data: Record<string, any> = {};
      for (const [k, v] of Object.entries(rest)) data[k] = v && typeof v === 'object' && '__ts' in v ? Timestamp.fromMillis((v as any).__ts) : v;
      batch.set(__id ? doc(db, name, String(__id)) : doc(collection(db, name)), data);
    }
    await batch.commit();
  }
}

export { db, auth, doc, updateDoc, deleteDoc, Timestamp };
