// Lazily loads the Firebase client SDK only when a reader actually interacts
// (reaction, view ping, ad click) so it never blocks first paint on public pages.
import type { Firestore } from 'firebase/firestore';

let dbPromise: Promise<Firestore> | null = null;

export function getLazyDb(): Promise<Firestore> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const [{ initializeApp, getApps, getApp }, { getFirestore }, cfg] = await Promise.all([
        import('firebase/app'),
        import('firebase/firestore'),
        import('../../firebase-applet-config.json'),
      ]);
      const app = getApps().length ? getApp() : initializeApp(cfg.default || (cfg as any));
      return getFirestore(app);
    })();
  }
  return dbPromise;
}

export async function incrementField(collection: string, id: string, field: string, by = 1) {
  try {
    const db = await getLazyDb();
    const { doc, updateDoc, increment } = await import('firebase/firestore');
    await updateDoc(doc(db, collection, id), { [field]: increment(by) });
  } catch (e) {
    // Engagement counters are best-effort; never surface to readers.
    if (process.env.NODE_ENV !== 'production') console.warn('increment failed', collection, id, field, e);
  }
}
