import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { roomCategories, settings } from '@/db/schema';
import { roomCategories as builtInCategories } from '@/lib/mock-data';
import type { RoomCategory } from '@/lib/types';

/** A category by id, from the database if present, otherwise the built-in list (inactive ones included). */
export async function findCategory(id: string): Promise<Pick<RoomCategory, 'id' | 'name' | 'basePrice' | 'maxOccupancy'> | null> {
  const [row] = await db.select().from(roomCategories).where(eq(roomCategories.id, id)).limit(1);
  if (row) return { id: row.id, name: row.name, basePrice: row.basePrice, maxOccupancy: row.maxOccupancy };
  const builtIn = builtInCategories.find((c) => c.id === id);
  return builtIn
    ? { id: builtIn.id, name: builtIn.name, basePrice: builtIn.basePrice, maxOccupancy: builtIn.maxOccupancy }
    : null;
}

/** GST rate used for draft bills: the admin's setting if saved, otherwise the previous hard-coded 12%. */
export async function currentTaxRate(): Promise<number> {
  return (await currentRates()).taxRate;
}

/** Tax and service-charge rates from Settings (GST falls back to the old 12% when nothing is saved). */
export async function currentRates(): Promise<{ taxRate: number; serviceChargeRate: number }> {
  const [row] = await db
    .select({ taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate })
    .from(settings)
    .where(eq(settings.id, 'main'))
    .limit(1);
  return { taxRate: row?.taxRate ?? 12, serviceChargeRate: row?.serviceChargeRate ?? 0 };
}

/**
 * Room charges for a booking: the price quoted when it was booked (covers every room and night),
 * or — for older bookings without one — the category's current rate × nights × rooms.
 */
export async function bookingRoomCharges(booking: {
  totalPrice: number | null;
  numberOfNights: number;
  numberOfRooms: number;
  categoryId: string;
}): Promise<number> {
  if (booking.totalPrice != null && booking.totalPrice > 0) return booking.totalPrice;
  const category = await findCategory(booking.categoryId);
  return category ? booking.numberOfNights * category.basePrice * Math.max(1, booking.numberOfRooms) : 0;
}

export const moneyRound = (n: number) => Math.round(n);
