import { db } from '@/db';
import { bookings, guests } from '@/db/schema';
import { badRequest, handle, json, readJson } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { getActiveCategories, hotelToday, nightsBetween } from '@/server/hotel';
import { publicBookingInput } from '@/server/validators';

const MAX_NIGHTS = 60;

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

  // The server decides the price — whatever the browser says is ignored.
  const totalPrice = nights * category.basePrice * input.numberOfRooms;

  const booking = await db.transaction(async (tx) => {
    const [guest] = await tx
      .insert(guests)
      .values({ name: input.guestName, email: input.guestEmail, phone: input.guestPhone, source: 'website' })
      .returning({ id: guests.id });

    const [created] = await tx
      .insert(bookings)
      .values({
        guestId: guest.id,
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
    return created;
  });

  return json({ id: booking.id }, { status: 201 });
});
