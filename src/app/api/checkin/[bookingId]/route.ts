import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { bookings, guests } from '@/db/schema';
import { conflict, handle, json, notFound, readJson, badRequest } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { isGuestImageUrl } from '@/server/cloudinary';
import { CHECKIN_OPEN_STATUSES, ensureGuest, findBooking } from '@/server/checkin';
import { checkinSubmitInput } from '@/server/validators';

type Ctx = { params: Promise<{ bookingId: string }> };

/** Public (QR link): the few booking details the check-in page needs. */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const { bookingId } = await params;
  const booking = await findBooking(bookingId);
  if (!booking) return notFound('Booking not found');

  let alreadySubmitted = false;
  if (booking.guestId) {
    const [guest] = await db.select().from(guests).where(eq(guests.id, booking.guestId)).limit(1);
    alreadySubmitted = !!(guest?.idFrontUrl && guest.idUploadedAt);
  }

  return json(
    {
      booking: {
        id: booking.id,
        guestName: booking.guestName,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        numberOfGuests: booking.numberOfGuests,
        status: booking.status,
      },
      alreadySubmitted,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
});

/**
 * Public (QR link): guest submits ID details. Replaces the old rule that let anyone update the
 * ID fields on a guest and `additionalGuests` on a booking — now only this exact shape is accepted,
 * only once, only for open bookings, and only with photos from this hotel's Cloudinary folder.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const limited = rateLimit(req, 'checkin', 20, 10 * 60_000);
  if (limited) return limited;

  const { bookingId } = await params;
  const input = checkinSubmitInput.parse(await readJson(req));

  const booking = await findBooking(bookingId);
  if (!booking) return notFound('Booking not found');
  if (!(CHECKIN_OPEN_STATUSES as readonly string[]).includes(booking.status)) {
    return conflict('This booking is no longer open for check-in.');
  }

  const guest = await ensureGuest(booking);
  if (guest.idFrontUrl && guest.idUploadedAt) {
    return conflict('ID documents were already submitted. Please see the front desk to change them.');
  }

  const urls = [
    input.primary.idFrontUrl,
    input.primary.idBackUrl,
    ...input.additional.flatMap((g) => [g.idFrontUrl, g.idBackUrl]),
  ].filter((u): u is string => !!u);
  if (!urls.every((u) => isGuestImageUrl(u, guest.id))) {
    return badRequest('Invalid photo link.');
  }

  await db.transaction(async (tx) => {
    await tx
      .update(guests)
      .set({
        age: input.primary.age,
        idType: input.primary.idType,
        idNumber: input.primary.idNumber,
        idFrontUrl: input.primary.idFrontUrl,
        idBackUrl: input.primary.idBackUrl ?? null,
        idUploadedAt: new Date(),
      })
      .where(eq(guests.id, guest.id));

    if (input.additional.length > 0) {
      await tx
        .update(bookings)
        .set({ additionalGuests: input.additional.map((g) => ({ ...g })) })
        .where(eq(bookings.id, booking.id));
    }
  });

  return json({ ok: true });
});
