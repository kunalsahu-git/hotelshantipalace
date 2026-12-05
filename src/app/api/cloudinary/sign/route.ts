import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-server';
import { GUEST_ID_PATTERN, signIdUpload } from '@/server/cloudinary';

/**
 * Legacy signer used by the admin check-in wizard (guestId supplied by the caller).
 * Requires an admin session.
 * The public QR check-in page uses /api/checkin/[bookingId]/sign instead.
 */
export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
  const body = await req.json().catch(() => ({}));
  const { guestId, side, guestIndex = 0 } = body as { guestId?: unknown; side?: unknown; guestIndex?: unknown };

  if (typeof guestId !== 'string' || !GUEST_ID_PATTERN.test(guestId) || (side !== 'front' && side !== 'back')) {
    return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
  }
  if (typeof guestIndex !== 'number' || !Number.isInteger(guestIndex) || guestIndex < 0 || guestIndex > 29) {
    return NextResponse.json({ error: 'Invalid guest index' }, { status: 400 });
  }

  const signed = signIdUpload(guestId, side, guestIndex);
  if (!signed) {
    console.error('[cloudinary/sign] Cloudinary environment variables are missing');
    return NextResponse.json({ error: 'Storage not configured' }, { status: 500 });
  }
  return NextResponse.json(signed);
}
