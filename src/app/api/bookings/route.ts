import { and, eq, gt, or } from 'drizzle-orm';
import { db } from '@/db';
import { bookings, guests } from '@/db/schema';
import { badRequest, conflict, handle, json, readJson } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { getActiveCategories, hotelToday, nightsBetween } from '@/server/hotel';
import { publicBookingInput } from '@/server/validators';
import { checkAvailability, lockCategoryInventory, unavailableMessage } from '@/server/availability';
import { notifyGuest, notifyStaff } from '@/server/notify';

const MAX_NIGHTS = 60;
/** The same request repeated inside this window (double click, retry, refresh) is one booking. */
const DUPLICATE_WINDOW_MS = 10 * 60_000;

/** Public: create a booking request from the website (replaces the old open `bookings` create rule). */
export const POST = handle(async (req: Request) => {
  const limited = rateLimit(req, 'booking', 5, 10 * 60_000);
  if (limited) return limited;

  const raw = (await readJson(req)) as Record<string, unknown>;
  // Honeypot tripped: pretend it worked so bots don't adapt.
  if (typeof raw?.website === 'string' && raw.website.length > 0) {
    return json({ id: crypto.randomUUID() }, { status: 201 });
  }

  const input = publicBookingInput.parse(raw);

  if (input.checkIn < hotelToday()) return badRequest('Check-in date cannot be in the past.');
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights > MAX_NIGHTS) return badRequest(`Online bookings are limited to ${MAX_NIGHTS} nights. Please contact us for longer stays.`);

  const categories = await getActiveCategories();
  const category = categories.find((c) => c.id === input.categoryId);
  if (!category) return badRequest('That room type is not available. Please choose another.');

  if (input.numberOfGuests > category.maxOccupancy * input.numberOfRooms) {
    const cap = category.maxOccupancy * input.numberOfRooms;
    return badRequest(
      `${category.name} fits at most ${category.maxOccupancy} guest${category.maxOccupancy === 1 ? '' : 's'} per room (${cap} for ${input.numberOfRooms} room${input.numberOfRooms === 1 ? '' : 's'}). Please add rooms or choose a larger room type.`
    );
  }

  // The server decides the price — whatever the browser says is ignored.
  const totalPrice = nights * category.basePrice * input.numberOfRooms;

  const outcome = await db.transaction(async (tx) => {
    // One booking decision per category at a time, so the last room can't be sold twice.
    await lockCategoryInventory(tx, category.id);

    const [duplicate] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.guestPhone, input.guestPhone),
          eq(bookings.checkIn, input.checkIn),
          eq(bookings.checkOut, input.checkOut),
          eq(bookings.categoryId, category.id),
          eq(bookings.source, 'website'),
          gt(bookings.createdAt, new Date(Date.now() - DUPLICATE_WINDOW_MS))
        )
      )
      .limit(1);
    if (duplicate) return { id: duplicate.id, duplicate: true as const };

    const availability = await checkAvailability(tx, {
      categoryId: category.id,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      rooms: input.numberOfRooms,
    });
    if (!availability.ok) return { unavailable: unavailableMessage(availability) };

    // Reuse the guest profile (phone, then e-mail) and only fill in what it is missing — never
    // overwrite what staff or an earlier visit recorded.
    const [existing] = await tx
      .select()
      .from(guests)
      .where(or(eq(guests.phone, input.guestPhone), eq(guests.email, input.guestEmail)))
      .limit(1);

    let guestId: string;
    if (existing) {
      guestId = existing.id;
      const fill: Partial<typeof guests.$inferInsert> = {};
      if (!existing.name) fill.name = input.guestName;
      if (!existing.phone) fill.phone = input.guestPhone;
      if (!existing.email) fill.email = input.guestEmail;
      if (Object.keys(fill).length) await tx.update(guests).set(fill).where(eq(guests.id, guestId));
    } else {
      const [guest] = await tx
        .insert(guests)
        .values({ name: input.guestName, email: input.guestEmail, phone: input.guestPhone, source: 'website' })
        .returning({ id: guests.id });
      guestId = guest.id;
    }

    const [created] = await tx
      .insert(bookings)
      .values({
        guestId,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        numberOfGuests: input.numberOfGuests,
        numberOfRooms: input.numberOfRooms,
        specialRequests: input.specialRequests || '',
        categoryId: category.id,
        categoryName: category.name,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        numberOfNights: nights,
        totalPrice,
        status: 'reserved',
        bookingType: 'advance',
        source: 'website',
      })
      .returning({ id: bookings.id });
    return { id: created.id, duplicate: false as const };
  });

  if ('unavailable' in outcome) return conflict(outcome.unavailable!);
  if (outcome.duplicate) return json({ id: outcome.id }, { status: 200 });

  // Best effort, a few seconds at most; failures are logged inside and never fail the booking.
  const summary =
    `${input.guestName} (${input.guestPhone}, ${input.guestEmail})\n` +
    `${category.name} x ${input.numberOfRooms} room(s), ${input.numberOfGuests} guest(s)\n` +
    `${input.checkIn} to ${input.checkOut} (${nights} night${nights === 1 ? '' : 's'}), Rs ${totalPrice}\n` +
    (input.specialRequests ? `Requests: ${input.specialRequests}\n` : '') +
    `Booking id: ${outcome.id}`;
  await Promise.allSettled([
    notifyStaff(`New booking request: ${input.guestName}, ${input.checkIn}`, summary),
    notifyGuest(
      input.guestEmail,
      'We received your booking request - Hotel Shanti Palace',
      `Dear ${input.guestName},\n\nThank you for your booking request. Here is what we have:\n\n${summary}\n\nOur team will contact you shortly to confirm.\n\nHotel Shanti Palace`
    ),
  ]);

  return json({ id: outcome.id }, { status: 201 });
});
