import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { verifyStaff } from '../../../src/lib/serverAuth';

export const dynamic = 'force-dynamic';

/**
 * Returns a short-lived Cloudinary signature so the browser can upload
 * directly without ever seeing the API secret.
 */
export async function POST(req: Request) {
  const staff = await verifyStaff(req);
  if (!staff) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: 'Cloudinary env vars are not configured on the server.' }, { status: 500 });
  }

  const timestamp = Math.round(Date.now() / 1000);
  const folder = process.env.CLOUDINARY_FOLDER || 'corizon24';
  const params: Record<string, string | number> = { folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  const signature = crypto.createHash('sha1').update(toSign + apiSecret).digest('hex');

  return NextResponse.json({ cloudName, apiKey, timestamp, folder, signature });
}
