import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { halls, roomCategories, settings } from '@/db/schema';
import { roomCategories as builtInCategories } from '@/lib/mock-data';
import type { Hall, RoomCategory } from '@/lib/types';

export const HOTEL_TIMEZONE = 'Asia/Kolkata';

/** Today's calendar date at the hotel, as YYYY-MM-DD. */
export function hotelToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: HOTEL_TIMEZONE }).format(now);
}

/** Whole nights between two YYYY-MM-DD days. */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const ms = Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/**
 * Room categories guests can book. Uses the database when it has categories (admin-managed),
 * and falls back to the built-in list — the same behaviour the site had with Firestore.
 */
export async function getActiveCategories(): Promise<RoomCategory[]> {
  const rows = await db.select().from(roomCategories);
  if (rows.length === 0) return builtInCategories.filter((c) => c.isActive);
  return rows.filter((r) => r.isActive).map((r) => ({ ...r })) as RoomCategory[];
}

export async function getActiveHalls(): Promise<Hall[]> {
  const rows = await db.select().from(halls).orderBy(asc(halls.sortOrder), asc(halls.name));
  return rows.filter((h) => h.isActive).map((h) => ({ ...h })) as Hall[];
}

export async function getHotelSettings() {
  const [row] = await db.select().from(settings).where(eq(settings.id, 'main')).limit(1);
  return row ?? null;
}
