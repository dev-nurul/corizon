import { NextResponse } from 'next/server';
import { verifyStaff } from '../../../src/lib/serverAuth';
import { translateMany, translateMarkdown } from '../../../src/lib/translate';

export const dynamic = 'force-dynamic';

/** Staff-only: machine-translate an article draft (title, summary, body) to English. */
export async function POST(req: Request) {
  if (!(await verifyStaff(req))) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  const { title = '', summary = '', content = '' } = await req.json().catch(() => ({}));
  if (String(title).length + String(summary).length + String(content).length > 60000) {
    return NextResponse.json({ ok: false, error: 'লেখাটি অনেক বড়।' }, { status: 400 });
  }
  const [[t, s], c] = await Promise.all([translateMany([String(title), String(summary)]), translateMarkdown(String(content))]);
  return NextResponse.json({ ok: true, titleEn: t, summaryEn: s, contentEn: c });
}
