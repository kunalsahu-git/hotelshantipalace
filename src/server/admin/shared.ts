import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { roomCategories, settings } from '@/db/schema';
import { roomCategories as builtInCategories } from '@/lib/mock-data';
import type { RoomCategory } from '@/lib/types';

/** A category by id, from the database if present, otherwise the built-in list (inactive ones included). */
export async function findCategory(id: string): Promise<Pick<RoomCategory, 'id' | 'name' | 'basePrice'> | null> {
  const [row] = await db.select().from(roomCategories).where(eq(roomCategories.id, id)).limit(1);
  if (row) return { id: row.id, name: row.name, basePrice: row.basePrice };
  const builtIn = builtInCategories.find((c) => c.id === id);
  return builtIn ? { id: builtIn.id, name: builtIn.name, basePrice: builtIn.basePrice } : null;
}

/** GST rate used for draft bills: the admin's setting if saved, otherwise the previous hard-coded 12%. */
export async function currentTaxRate(): Promise<number> {
  const [row] = await db.select({ taxRate: settings.taxRate }).from(settings).where(eq(settings.id, 'main')).limit(1);
  return row?.taxRate ?? 12;
}

export const moneyRound = (n: number) => Math.round(n);
