import 'server-only';
import { and, count, eq, gt, lt, ne, notInArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { bookings, rooms } from '@/db/schema';

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Either the pool or an open transaction. */
export type Executor = typeof db | Tx;

export type Availability = { ok: boolean; available: number; requested: number };

/** Bookings in these states no longer hold a room. */
const RELEASED = ['cancelled', 'no_show', 'checked_out'] as const;

/**
 * Serialises availability decisions for one category inside a transaction, so two people booking
 * the last room at the same moment can't both succeed. Released automatically at commit/rollback.
 */
export async function lockCategoryInventory(tx: Tx, categoryId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inventory:${categoryId}`}))`);
}

/**
 * Rooms of a category free for [checkIn, checkOut) (checkOut day itself is free for the next guest).
 *   available = (active rooms in the category that aren't in maintenance)
 *             - rooms held by non-cancelled / non-no-show / non-checked-out overlapping bookings.
 * A category with no room rows at all has unknown inventory, so it is never blocked.
 *
 * `excludeBookingId` ignores one booking (used when extending its own stay).
 */
export async function checkAvailability(
  executor: Executor,
  p: { categoryId: string; checkIn: string; checkOut: string; rooms: number; excludeBookingId?: string }
): Promise<Availability> {
  const requested = p.rooms;

  const [{ total }] = await executor.select({ total: count() }).from(rooms).where(eq(rooms.categoryId, p.categoryId));
  if (total === 0) return { ok: true, available: requested, requested };

  const [{ usable }] = await executor
    .select({ usable: count() })
    .from(rooms)
    .where(and(eq(rooms.categoryId, p.categoryId), eq(rooms.isActive, true), ne(rooms.status, 'maintenance')));

  const [{ held }] = await executor
    .select({ held: sql<number>`coalesce(sum(${bookings.numberOfRooms}), 0)::int` })
    .from(bookings)
    .where(
      and(
        eq(bookings.categoryId, p.categoryId),
        notInArray(bookings.status, [...RELEASED]),
        lt(bookings.checkIn, p.checkOut),
        gt(bookings.checkOut, p.checkIn),
        p.excludeBookingId ? ne(bookings.id, p.excludeBookingId) : undefined
      )
    );

  const available = Math.max(0, usable - Number(held));
  return { ok: available >= requested, available, requested };
}

export function unavailableMessage(a: Availability) {
  return a.available > 0
    ? `Only ${a.available} room${a.available === 1 ? '' : 's'} of this type ${a.available === 1 ? 'is' : 'are'} available for those dates.`
    : 'No rooms of this type are available for those dates.';
}
