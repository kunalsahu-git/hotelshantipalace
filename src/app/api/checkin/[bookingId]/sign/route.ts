import { handle, json, notFound, readJson } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { signIdUpload } from '@/server/cloudinary';
import { CHECKIN_OPEN_STATUSES, ensureGuest, findBooking } from '@/server/checkin';
import { conflict } from '@/server/http';
import { signUploadInput } from '@/server/validators';

/**
 * Public (QR link): signs a Cloudinary upload for this booking's guest.
 * The guest folder comes from the booking on the server — callers can't pick someone else's folder.
 */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ bookingId: string }> }) => {
  const limited = rateLimit(req, 'checkin-sign', 40, 10 * 60_000);
  if (limited) return limited;

  const { bookingId } = await params;
  const { side, guestIndex } = signUploadInput.parse(await readJson(req));

  const booking = await findBooking(bookingId);
  if (!booking) return notFound('Booking not found');
  if (!(CHECKIN_OPEN_STATUSES as readonly string[]).includes(booking.status)) {
    return conflict('This booking is no longer open for check-in.');
  }

  const guest = await ensureGuest(booking);
  if (guest.idFrontUrl && guest.idUploadedAt) {
    return conflict('ID documents were already submitted. Please see the front desk to change them.');
  }
  const signed = signIdUpload(guest.id, side, guestIndex);
  if (!signed) return json({ error: 'Storage not configured' }, { status: 500 });
  return json(signed);
});
