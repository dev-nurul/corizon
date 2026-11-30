// Firestore backup / restore using the Admin service account in .env.
//   npm run db:backup                 → backups/<project>-<date>.json
//   npm run db:restore -- <file.json>                → writes every collection into the project in .env
//   npm run db:restore -- <file.json> --missing-only → only adds documents that don't exist yet
// Timestamps are stored as {"__ts": <ms>} so they round-trip exactly.
import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';

function loadEnv() {
  if (!fs.existsSync('.env')) return;
  for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
loadEnv();
const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!b64) throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 is missing from .env');
const sa = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();
const { Timestamp } = admin.firestore;

const toJson = (v) =>
  v instanceof Timestamp ? { __ts: v.toMillis() }
  : Array.isArray(v) ? v.map(toJson)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toJson(x)]))
  : v;
const fromJson = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) && '__ts' in v && Object.keys(v).length === 1 ? Timestamp.fromMillis(v.__ts)
  : Array.isArray(v) ? v.map(fromJson)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromJson(x)]))
  : v;

async function backup() {
  const out = { source: sa.project_id, exportedAt: new Date().toISOString(), collections: {} };
  for (const col of await db.listCollections()) {
    const snap = await col.get();
    out.collections[col.id] = snap.docs.map((d) => ({ __id: d.id, ...toJson(d.data()) }));
    console.log(`${col.id}: ${snap.size}`);
  }
  fs.mkdirSync('backups', { recursive: true });
  const file = path.join('backups', `${sa.project_id}-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`saved ${file}`);
}

// --missing-only: add documents that don't exist yet; never overwrite existing ones.
async function restore(file, missingOnly = false) {
  const { collections } = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [name, all] of Object.entries(collections)) {
    let rows = all;
    if (missingOnly && rows.length) {
      const existing = new Set((await db.collection(name).select().get()).docs.map((d) => d.id));
      rows = rows.filter((r) => !existing.has(String(r.__id)));
    }
    for (let i = 0; i < rows.length; i += 400) {
      const batch = db.batch();
      for (const { __id, ...data } of rows.slice(i, i + 400)) batch.set(db.collection(name).doc(String(__id)), fromJson(data));
      await batch.commit();
    }
    console.log(`${name}: ${rows.length} written${missingOnly ? ` (${all.length - rows.length} already existed, skipped)` : ''}`);
  }
  console.log(`restored into ${sa.project_id}`);
}

const [cmd, arg, flag] = process.argv.slice(2);
if (cmd === 'backup') await backup();
else if (cmd === 'restore' && arg) await restore(arg, flag === '--missing-only');
else console.log('usage: node scripts/db.mjs backup | restore <file.json>');
process.exit(0);
