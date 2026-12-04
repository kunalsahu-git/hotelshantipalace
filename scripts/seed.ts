/**
 * Seed the built-in room categories into Postgres so they can be edited in the admin panel.
 *
 *   npm run db:seed
 *
 * Safe to re-run: existing categories (same id) are left untouched.
 * Not needed if you migrate from Firestore and it already has categories.
 */
import { db, pool } from '../src/db';
import { roomCategories } from '../src/db/schema';
import { roomCategories as builtIn } from '../src/lib/mock-data';

async function main() {
  const rows = builtIn.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    basePrice: c.basePrice,
    maxOccupancy: c.maxOccupancy,
    amenities: c.amenities,
    photoUrl: c.photoUrl,
    imageHint: c.imageHint,
    gallery: c.gallery,
    isActive: c.isActive,
  }));
  const inserted = await db.insert(roomCategories).values(rows).onConflictDoNothing().returning({ id: roomCategories.id });
  console.log(`Room categories: ${inserted.length} added, ${rows.length - inserted.length} already present.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
