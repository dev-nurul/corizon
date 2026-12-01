// Pre-translates every article that has no English yet (free Google endpoint, no key)
// and saves it, so English readers never wait for on-the-fly translation.
//   npm run translate:all
// Uses the same fields/markers as src/lib/lang.ts; never touches editor-written English.
import fs from 'node:fs';
import admin from 'firebase-admin';

const env = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || (env.match(/^FIREBASE_SERVICE_ACCOUNT_BASE64=(.*)$/m) || [])[1];
if (!b64) throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 is missing from .env');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(Buffer.from(b64, 'base64').toString('utf8'))) });
const db = admin.firestore();

const BANGLA = /[ঀ-৿]/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hashText = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

async function translate(texts) {
  const out = [...texts];
  const idx = texts.map((t, i) => (t && BANGLA.test(t) ? i : -1)).filter((i) => i >= 0);
  let batch = [], size = 0;
  const flush = async () => {
    if (!batch.length) return;
    const body = new URLSearchParams(); batch.forEach((i) => body.append('q', texts[i]));
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await fetch('https://translate.googleapis.com/translate_a/t?client=gtx&sl=bn&tl=en', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body });
      if (r.ok) {
        const j = await r.json(); const arr = Array.isArray(j) ? j : [j];
        batch.forEach((i, k) => { const v = Array.isArray(arr[k]) ? arr[k][0] : arr[k]; if (v) out[i] = String(v); });
        break;
      }
      await sleep(2000 * (attempt + 1));
    }
    batch = []; size = 0; await sleep(250);
  };
  for (const i of idx) { if (batch.length && (size + texts[i].length > 4500 || batch.length >= 80)) await flush(); batch.push(i); size += texts[i].length; }
  await flush();
  return out;
}

async function translateMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const parts = lines.map((line) => {
    if (!line.trim() || !BANGLA.test(line)) return null;
    const im = line.match(/^(\s*!\[)([^\]]*)(\]\([^)\s]+)(?:\s+"([^"]*)")?(\)\s*)$/);
    if (im) return { prefix: im[1], text: im[2], suffix: `${im[3]}${im[4] ? ` "${im[4]}"` : ''}${im[5]}`, urls: [] };
    const m = line.match(/^(\s*(?:#{1,4}\s+|>\s?|[-*•]\s+|(?:\d+|[০-৯]+)[.)]\s+)?)(.*)$/);
    const urls = [];
    const text = m[2].replace(/\]\(([^)\s]+)\)/g, (_x, u) => { urls.push(u); return `](§${urls.length - 1}§)`; });
    return { prefix: m[1], text, suffix: '', urls };
  });
  const tr = await translate(parts.map((p) => (p ? p.text : '')));
  return lines.map((line, i) => { const p = parts[i]; if (!p) return line; const t = (tr[i] || p.text).replace(/§\s*(\d+)\s*§/g, (_x, n) => p.urls[+n] ?? ''); return `${p.prefix}${t}${p.suffix}`; }).join('\n');
}

const snap = await db.collection('news').get();
let titles = 0, bodies = 0, n = 0;
for (const doc of snap.docs) {
  const a = doc.data(); const patch = {};
  const src = hashText(`${a.title || ''}\n${a.summary || ''}\n${a.author || ''}`);
  if (!a.titleEn || (a.enAuto && a.enSrc !== src)) {
    const [t, s, au] = await translate([a.title || '', a.summary || '', a.author || '']);
    if (t && t !== a.title) { Object.assign(patch, { titleEn: t, summaryEn: s === a.summary ? '' : s, authorEn: au === a.author ? '' : au, enAuto: true, enSrc: src }); titles++; }
  }
  if (a.content && (!a.contentEn || (a.contentEnSrc && a.contentEnSrc !== hashText(a.content)))) {
    const c = await translateMarkdown(a.content);
    const [cap] = a.imageCaption && !a.imageCaptionEn ? await translate([a.imageCaption]) : [a.imageCaptionEn || ''];
    if (c && c !== a.content) { Object.assign(patch, { contentEn: c, contentEnSrc: hashText(a.content), imageCaptionEn: cap || '' }); bodies++; }
  }
  if (Object.keys(patch).length) await doc.ref.set(patch, { merge: true });
  if (++n % 25 === 0) console.log(`${n}/${snap.size} checked · ${titles} headlines · ${bodies} bodies translated`);
}
console.log(`done: ${snap.size} articles · ${titles} headlines · ${bodies} bodies translated`);
process.exit(0);
