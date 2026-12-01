// Free Bangla → English machine translation (Google Translate's public web
// endpoint — no API key). Server-only.
//
// Cost control: every result is (1) kept in memory on this server instance and
// (2) saved onto the article in Firestore by lib/lang.ts, so each text is
// translated once, not on every page view. Any failure returns the original
// Bangla text — translation can never break a page.
import 'server-only';

const ENDPOINT = 'https://translate.googleapis.com/translate_a/t?client=gtx&sl=bn&tl=en';
const MAX_CHARS = 4500; // per request
const MAX_ITEMS = 80; // per request
const TIMEOUT_MS = 8000;
const CONCURRENCY = 4;

const memo = new Map<string, string>();
const BANGLA = /[ঀ-৿]/;

/** Short stable hash, used to detect when the Bangla source text changed. */
export function hashText(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

async function requestBatch(texts: string[]): Promise<string[]> {
  const body = new URLSearchParams();
  for (const t of texts) body.append('q', t);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body,
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`translate ${res.status}`);
    const json = await res.json();
    // One q → may return a string or [string]; many q → string[] (or [text, lang] pairs).
    const arr: unknown[] = Array.isArray(json) ? json : [json];
    const out = arr.map((x) => (Array.isArray(x) ? String(x[0] ?? '') : String(x ?? '')));
    if (out.length !== texts.length) throw new Error('translate: length mismatch');
    return out;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Translates many strings, preserving order. Empty / non-Bangla strings are
 * returned unchanged; failures fall back to the original text.
 */
export async function translateMany(texts: string[]): Promise<string[]> {
  const todo = [...new Set(texts.filter((t) => t && BANGLA.test(t) && !memo.has(t)))];

  // Pack into requests under the size limits.
  const batches: string[][] = [];
  let cur: string[] = [];
  let size = 0;
  for (const t of todo) {
    if (cur.length && (size + t.length > MAX_CHARS || cur.length >= MAX_ITEMS)) {
      batches.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(t);
    size += t.length;
  }
  if (cur.length) batches.push(cur);

  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    await Promise.all(
      batches.slice(i, i + CONCURRENCY).map(async (b) => {
        try {
          const res = await requestBatch(b);
          b.forEach((src, j) => res[j] && memo.set(src, res[j]));
        } catch (e) {
          console.error('[translate] batch failed, showing Bangla', String(e).slice(0, 120));
        }
      }),
    );
  }
  if (memo.size > 20000) memo.clear();
  return texts.map((t) => (t && memo.has(t) ? memo.get(t)! : t));
}

export async function translateOne(text: string): Promise<string> {
  return (await translateMany([text]))[0];
}

/**
 * Translates an article body written in the site's Markdown, keeping its
 * structure: headings/quotes/list markers, image and video lines, and link
 * URLs are preserved; only the human text is translated.
 */
export async function translateMarkdown(md: string): Promise<string> {
  if (!md || !BANGLA.test(md)) return md;
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  type Part = { prefix: string; text: string; suffix: string; urls: string[] } | null;

  const parts: Part[] = lines.map((line) => {
    if (!line.trim() || !BANGLA.test(line)) return null;
    // Image: translate only the caption (and credit).
    const im = line.match(/^(\s*!\[)([^\]]*)(\]\([^)\s]+)(?:\s+"([^"]*)")?(\)\s*)$/);
    if (im) return { prefix: im[1], text: im[2], suffix: `${im[3]}${im[4] ? ` "${im[4]}"` : ''}${im[5]}`, urls: [] };
    const m = line.match(/^(\s*(?:#{1,4}\s+|>\s?|[-*•]\s+|(?:\d+|[০-৯]+)[.)]\s+)?)(.*)$/)!;
    // Protect link targets so the translator can't mangle them.
    const urls: string[] = [];
    const text = m[2].replace(/\]\(([^)\s]+)\)/g, (_x, u) => {
      urls.push(u);
      return `](§${urls.length - 1}§)`;
    });
    return { prefix: m[1], text, suffix: '', urls };
  });

  const sources = parts.map((p) => (p ? p.text : ''));
  const translated = await translateMany(sources);
  return lines
    .map((line, i) => {
      const p = parts[i];
      if (!p) return line;
      let t = translated[i] || p.text;
      t = t.replace(/§\s*(\d+)\s*§/g, (_x, n) => p.urls[Number(n)] ?? '');
      return `${p.prefix}${t}${p.suffix}`;
    })
    .join('\n');
}
