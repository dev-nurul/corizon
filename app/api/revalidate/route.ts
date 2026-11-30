import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { verifyStaff } from '../../../src/lib/serverAuth';

export const dynamic = 'force-dynamic';

/** Called by the admin panel after every save so changes appear instantly. */
export async function POST(req: Request) {
  const staff = await verifyStaff(req);
  if (!staff) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

  let body: { scope?: 'news' | 'site' | 'all'; ids?: string[] } = {};
  try {
    body = await req.json();
  } catch {}
  const scope = body.scope || 'all';
  if (scope === 'news' || scope === 'all') revalidateTag('news');
  if (scope === 'site' || scope === 'all') revalidateTag('site');
  // Full refresh (Admin → Tools) also reloads the archive list used by older pages.
  if (scope === 'all') revalidateTag('news-deep');
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true, scope });
}
