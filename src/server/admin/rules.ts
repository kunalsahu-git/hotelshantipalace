import 'server-only';
import { and, count, eq, inArray, ne } from 'drizzle-orm';
import { bills, bookings, maintenanceTickets, rooms } from '@/db/schema';
import { badRequest, conflict } from '@/server/http';
import { checkAvailability, lockCategoryInventory, unavailableMessage, type Tx } from '@/server/availability';
import { bookingRoomCharges, findCategory } from '@/server/admin/shared';
import { nightsBetween } from '@/server/hotel';
import type { ResourceName } from '@/server/admin/resources';

/**
 * Business rules for the generic admin CRUD endpoints. They run inside the request's transaction
 * (the row being changed is already locked with FOR UPDATE) and throw a Response (400 / 409) to refuse.
 */
type Row = Record<string, unknown>;
const ACTIVE_BOOKING = ['reserved', 'checked_in'] as const;
const MAX_NIGHTS = 365;

// ---------------------------------------------------------------- create

export function checkCreate(name: ResourceName, item: Row) {
  if (name === 'rooms' && item.status === 'occupied') {
    throw badRequest('A room becomes occupied when a guest is checked in, not by setting its status.');
  }
}

// ---------------------------------------------------------------- patch

/** Returns the patch to actually write (the rules may add or drop fields). */
export async function preparePatch(
  tx: Tx,
  name: ResourceName,
  existing: Row,
  patch: Row,
  opts: { allowOverbooking?: boolean } = {}
): Promise<Row> {
  if (name === 'rooms') return prepareRoomPatch(existing as typeof rooms.$inferSelect, patch);
  if (name === 'bookings') return prepareBookingPatch(tx, existing as typeof bookings.$inferSelect, patch, opts);
  return patch;
}

function prepareRoomPatch(room: typeof rooms.$inferSelect, patch: Row): Row {
  const p = { ...patch };

  if (p.status !== undefined && p.status !== room.status) {
    if (p.status === 'occupied') throw conflict('Check a guest in instead of marking the room occupied.');
    if (room.status === 'occupied') throw conflict('Check the guest out first.');
    // Keep housekeeping in step unless the caller set it explicitly.
    if (p.housekeepingStatus === undefined) {
      if (p.status === 'dirty') p.housekeepingStatus = 'dirty';
      else if (p.status === 'available' && !room.currentBookingId) p.housekeepingStatus = 'clean';
    }
  } else if (p.status === room.status) {
    delete p.status;
  }

  if (p.isActive === false && room.status === 'occupied') {
    throw conflict('This room has a guest in it. Check the guest out before deactivating it.');
  }
  return p;
}

async function prepareBookingPatch(
  tx: Tx,
  b: typeof bookings.$inferSelect,
  patch: Row,
  opts: { allowOverbooking?: boolean }
): Promise<Row> {
  const p = { ...patch };

  if (p.status !== undefined) {
    if (p.status === b.status) delete p.status;
    else if (!(b.status === 'reserved' && p.status === 'no_show')) {
      throw conflict(
        'A booking can only be changed from reserved to no-show here. Use the check-in, check-out and cancel actions for everything else.'
      );
    }
  }

  const newIn = (p.checkIn as string | undefined) ?? b.checkIn;
  const newOut = (p.checkOut as string | undefined) ?? b.checkOut;
  const newRooms = (p.numberOfRooms as number | undefined) ?? b.numberOfRooms;
  const staysChanged = newIn !== b.checkIn || newOut !== b.checkOut || newRooms !== b.numberOfRooms;

  if (staysChanged) {
    if (b.status === 'checked_in') {
      throw conflict('This guest is checked in. Use "Extend stay" to change the check-out date.');
    }
    if (b.status !== 'reserved') {
      throw conflict(`This booking is ${b.status.replace('_', ' ')}, so its dates and rooms can't be changed.`);
    }
    if (newIn >= newOut) throw badRequest('Check-out must be after check-in.');
    const nights = nightsBetween(newIn, newOut);
    if (nights > MAX_NIGHTS) throw badRequest(`A booking can be at most ${MAX_NIGHTS} nights.`);

    // Keep the quoted nightly rate per room and apply it to the new nights / rooms.
    const quoted = await bookingRoomCharges(b);
    const perRoomNight = b.numberOfNights > 0 ? quoted / (b.numberOfNights * Math.max(1, b.numberOfRooms)) : 0;
    p.numberOfNights = nights;
    p.totalPrice = Math.round(perRoomNight * nights * newRooms);

    if (!opts.allowOverbooking) {
      await lockCategoryInventory(tx, b.categoryId);
      const availability = await checkAvailability(tx, {
        categoryId: b.categoryId,
        checkIn: newIn,
        checkOut: newOut,
        rooms: newRooms,
        excludeBookingId: b.id,
      });
      if (!availability.ok) throw conflict(unavailableMessage(availability));
    }
  }

  if ((p.numberOfGuests !== undefined || p.numberOfRooms !== undefined) && !opts.allowOverbooking) {
    const guestsCount = (p.numberOfGuests as number | undefined) ?? b.numberOfGuests;
    const category = await findCategory(b.categoryId);
    if (category && guestsCount > category.maxOccupancy * newRooms) {
      const cap = category.maxOccupancy * newRooms;
      throw badRequest(
        `${category.name} fits at most ${category.maxOccupancy} guest${category.maxOccupancy === 1 ? '' : 's'} per room (${cap} for ${newRooms} room${newRooms === 1 ? '' : 's'}).`
      );
    }
  }
  return p;
}

/** Keeps denormalised copies of a name in step after a rename. */
export async function afterPatch(tx: Tx, name: ResourceName, before: Row, after: Row) {
  if (name === 'rooms' && before.roomNumber !== after.roomNumber) {
    const roomId = after.id as string;
    const roomNumber = after.roomNumber as string;
    const active = await tx
      .update(bookings)
      .set({ roomNumber })
      .where(and(eq(bookings.roomId, roomId), inArray(bookings.status, [...ACTIVE_BOOKING])))
      .returning({ id: bookings.id });
    if (active.length > 0) {
      await tx
        .update(bills)
        .set({ roomNumber })
        .where(
          and(
            inArray(
              bills.bookingId,
              active.map((r) => r.id)
            ),
            eq(bills.isFinal, false)
          )
        );
    }
    await tx
      .update(maintenanceTickets)
      .set({ roomNumber })
      .where(and(eq(maintenanceTickets.roomId, roomId), ne(maintenanceTickets.status, 'resolved')));
  }

  if (name === 'roomCategories' && before.name !== after.name) {
    const categoryId = after.id as string;
    const categoryName = after.name as string;
    await tx.update(rooms).set({ categoryName }).where(eq(rooms.categoryId, categoryId));
    await tx
      .update(bookings)
      .set({ categoryName })
      .where(and(eq(bookings.categoryId, categoryId), inArray(bookings.status, [...ACTIVE_BOOKING])));
  }
}

// ---------------------------------------------------------------- delete

/** Throws 409 if deleting this row would orphan or destroy something that matters. */
export async function checkRemovable(tx: Tx, name: ResourceName, row: Row) {
  const id = row.id as string;

  if (name === 'rooms') {
    if (row.status === 'occupied') throw conflict('This room has a guest in it. Check the guest out first.');
    const [{ n }] = await tx
      .select({ n: count() })
      .from(bookings)
      .where(and(eq(bookings.roomId, id), inArray(bookings.status, [...ACTIVE_BOOKING])));
    if (n > 0) throw conflict('This room still has reserved or checked-in bookings. Move or cancel them first.');
  }

  if (name === 'roomCategories') {
    const [{ n }] = await tx.select({ n: count() }).from(rooms).where(eq(rooms.categoryId, id));
    if (n > 0) {
      throw conflict(
        `${n} room${n === 1 ? ' still uses' : 's still use'} this category. Move them to another category first.`
      );
    }
    const [{ m }] = await tx
      .select({ m: count() })
      .from(bookings)
      .where(and(eq(bookings.categoryId, id), inArray(bookings.status, [...ACTIVE_BOOKING])));
    if (m > 0) throw conflict('There are reserved or checked-in bookings for this category. Deactivate it instead.');
  }

  if (name === 'guests') {
    const [{ n }] = await tx
      .select({ n: count() })
      .from(bookings)
      .where(and(eq(bookings.guestId, id), ne(bookings.status, 'cancelled')));
    if (n > 0) throw conflict("This guest has bookings on record, so the profile can't be deleted.");
    const [{ m }] = await tx.select({ m: count() }).from(bills).where(eq(bills.guestId, id));
    if (m > 0) throw conflict("This guest has bills on record, so the profile can't be deleted.");
  }

  if (name === 'bills') {
    const settled = row.paymentStatus === 'paid' || row.isFinal === true;
    if (settled && row.paymentStatus !== 'void') {
      throw conflict('This bill is final or paid. Void it first, then it can be deleted.');
    }
  }
}
