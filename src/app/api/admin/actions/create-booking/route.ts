import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bookings, guests, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, conflict, handle, json, notFound, readJson } from '@/server/http';
import { findCategory } from '@/server/admin/shared';
import { hotelToday, nightsBetween } from '@/server/hotel';
import { checkAvailability, lockCategoryInventory, unavailableMessage } from '@/server/availability';
import { isoDay } from '@/server/validators';

const input = z
  .object({
    guestName: z.string().trim().min(2).max(100),
    guestPhone: z.string().trim().min(5).max(20),
    guestEmail: z.string().trim().max(200).default(''),
    numberOfGuests: z.number().int().min(1).max(30),
    categoryId: z.string().min(1),
    checkIn: isoDay,
    checkOut: isoDay,
    specialRequests: z.string().trim().max(1000).default(''),
    bookingType: z.enum(['advance', 'walkin']),
    /** Check the guest straight into this room. */
    instantRoomId: z.string().min(1).optional(),
    /** Staff override: skip the availability and occupancy checks. */
    allowOverbooking: z.boolean().optional(),
  })
  .refine((d) => d.checkIn < d.checkOut, { message: 'Check-out must be after check-in', path: ['checkOut'] });

/** Staff-created booking or walk-in: finds-or-creates the guest by phone, prices it, optionally checks in. */
export const POST = handle(async (req: Request) => {
  const session = await requireAdmin();
  const data = input.parse(await readJson(req));

  const category = await findCategory(data.categoryId);
  if (!category) return badRequest('Unknown room category.');
  if (data.checkIn < hotelToday()) return badRequest('Check-in date cannot be in the past.');
  if (!data.allowOverbooking && data.numberOfGuests > category.maxOccupancy) {
    return badRequest(
      `${category.name} fits at most ${category.maxOccupancy} guest${category.maxOccupancy === 1 ? '' : 's'} per room.`
    );
  }
  const nights = nightsBetween(data.checkIn, data.checkOut);

  const result = await db.transaction(async (tx) => {
    await lockCategoryInventory(tx, category.id);
    if (!data.allowOverbooking) {
      const availability = await checkAvailability(tx, {
        categoryId: category.id,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        rooms: 1,
      });
      if (!availability.ok) throw conflict(unavailableMessage(availability));
    }

    let room: typeof rooms.$inferSelect | undefined;
    if (data.instantRoomId) {
      [room] = await tx.select().from(rooms).where(eq(rooms.id, data.instantRoomId)).for('update');
      if (!room || !room.isActive) throw notFound('Room not found');
      if (room.categoryId !== category.id) {
        throw badRequest(`Room ${room.roomNumber} is not a ${category.name} room.`);
      }
      if (room.status === 'occupied' || room.status === 'maintenance') {
        throw conflict(`Room ${room.roomNumber} is ${room.status}. Please choose another room.`);
      }
    }

    // Guest: reuse by phone number, filling only what the profile is missing (never overwrite the
    // name or blank an e-mail that is already on file), or create a new profile.
    const [existing] = await tx.select().from(guests).where(eq(guests.phone, data.guestPhone)).limit(1);
    let guestId: string;
    if (existing) {
      guestId = existing.id;
      const fill: Partial<typeof guests.$inferInsert> = {};
      if (!existing.name) fill.name = data.guestName;
      if (!existing.email && data.guestEmail) fill.email = data.guestEmail;
      if (Object.keys(fill).length) await tx.update(guests).set(fill).where(eq(guests.id, guestId));
    } else {
      const [g] = await tx
        .insert(guests)
        .values({ name: data.guestName, phone: data.guestPhone, email: data.guestEmail, source: 'walkin' })
        .returning({ id: guests.id });
      guestId = g.id;
    }

    const [booking] = await tx
      .insert(bookings)
      .values({
        guestId,
        guestName: data.guestName,
        guestPhone: data.guestPhone,
        guestEmail: data.guestEmail,
        numberOfGuests: data.numberOfGuests,
        numberOfRooms: 1,
        categoryId: category.id,
        categoryName: category.name,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        numberOfNights: nights,
        totalPrice: nights * category.basePrice,
        status: room ? 'checked_in' : 'reserved',
        bookingType: data.bookingType,
        source: 'admin',
        specialRequests: data.specialRequests,
        createdBy: session.user.name,
        ...(room ? { roomId: room.id, roomNumber: room.roomNumber } : {}),
      })
      .returning({ id: bookings.id });

    if (room) {
      await tx
        .update(rooms)
        .set({ status: 'occupied', currentBookingId: booking.id })
        .where(eq(rooms.id, room.id));
    }
    return { id: booking.id, roomNumber: room?.roomNumber ?? null };
  });

  return json(result, { status: 201 });
});
