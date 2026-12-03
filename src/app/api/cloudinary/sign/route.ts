import { NextRequest, NextResponse } from 'next/server';
import { signIdUpload } from '@/server/cloudinary';

/**
 * Legacy signer used by the admin check-in wizard (guestId supplied by the caller).
 * TODO(phase 3): require an admin session here once the admin panel uses Better Auth.
 * The public QR check-in page uses /api/checkin/[bookingId]/sign instead.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { guestId, side, guestIndex } = body as { guestId?: string; side?: string; guestIndex?: number };

  if (!guestId || typeof guestId !== 'string' || (side !== 'front' && side !== 'back')) {
    return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
  }

  const signed = signIdUpload(guestId, side, typeof guestIndex === 'number' ? guestIndex : 0);
  if (!signed) {
    console.error('[cloudinary/sign] Cloudinary environment variables are missing');
    return NextResponse.json({ error: 'Storage not configured' }, { status: 500 });
  }
  return NextResponse.json(signed);
}
