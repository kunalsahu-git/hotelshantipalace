import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { settings } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, handle, json, notFound, readJson } from '@/server/http';
import { columnsOf, getResource, patchSchema } from '@/server/admin/resources';
import { afterPatch, checkRemovable, preparePatch } from '@/server/admin/rules';

type Ctx = { params: Promise<{ resource: string; id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const res = getResource(resource);
  if (!res) return notFound('Unknown resource');

  const idCol = columnsOf(res.table).id;
  const [row] = await db.select().from(res.table).where(eq(idCol, id)).limit(1);
  if (!row) return notFound();
  return json(row, { headers: { 'Cache-Control': 'no-store' } });
});

/**
 * PATCH — partial update, with the business rules in server/admin/rules.ts.
 * On `settings` this creates the single row if it doesn't exist yet.
 * On `bookings` the body may also carry `allowOverbooking: true` (not a column) to skip availability checks.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const res = getResource(resource);
  if (!res) return notFound('Unknown resource');

  let body = await readJson(req, 500_000);
  let allowOverbooking = false;
  if (res.name === 'bookings' && body && typeof body === 'object' && !Array.isArray(body) && 'allowOverbooking' in body) {
    const { allowOverbooking: flag, ...rest } = body as Record<string, unknown>;
    allowOverbooking = flag === true;
    body = rest;
  }
  const patch = patchSchema(res).parse(body) as Record<string, unknown>;
  const idCol = columnsOf(res.table).id;

  if (res.name === 'settings') {
    if (id !== 'main') return badRequest('Settings id must be "main"');
    // Partial updates are fine: a brand-new row just needs a hotel name, so default it.
    const values = { hotelName: 'Hotel Shanti Palace', ...patch, id: 'main' };
    if (Object.keys(patch).length === 0) {
      await db.insert(settings).values(values as never).onConflictDoNothing();
      const [row] = await db.select().from(settings).where(eq(settings.id, 'main')).limit(1);
      return json(row);
    }
    const [row] = await db
      .insert(settings)
      .values(values as never)
      .onConflictDoUpdate({ target: settings.id, set: patch as never })
      .returning();
    return json(row);
  }

  if (Object.keys(patch).length === 0) return badRequest('Nothing to update');

  const row = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(res.table).where(eq(idCol, id)).for('update');
    if (!existing) return null;

    const finalPatch = await preparePatch(tx, res.name, existing as Record<string, unknown>, patch, { allowOverbooking });
    if (Object.keys(finalPatch).length === 0) return existing;

    const [updated] = await tx.update(res.table).set(finalPatch as never).where(eq(idCol, id)).returning();
    await afterPatch(tx, res.name, existing as Record<string, unknown>, updated as Record<string, unknown>);
    return updated;
  });
  if (!row) return notFound();
  return json(row);
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const res = getResource(resource);
  if (!res) return notFound('Unknown resource');
  if (!res.remove) return badRequest('This resource cannot be deleted');

  const idCol = columnsOf(res.table).id;
  const found = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(res.table).where(eq(idCol, id)).for('update');
    if (!row) return false;
    await checkRemovable(tx, res.name, row as Record<string, unknown>);
    await tx.delete(res.table).where(eq(idCol, id));
    return true;
  });
  if (!found) return notFound();
  return json({ ok: true });
});
