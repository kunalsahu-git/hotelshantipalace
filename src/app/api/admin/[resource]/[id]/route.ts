import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, handle, json, notFound, readJson } from '@/server/http';
import { columnsOf, getResource, patchSchema } from '@/server/admin/resources';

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

/** PATCH — partial update. On `settings` this creates the single row if it doesn't exist yet. */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const res = getResource(resource);
  if (!res) return notFound('Unknown resource');

  const patch = patchSchema(res).parse(await readJson(req, 500_000));
  const idCol = columnsOf(res.table).id;

  if (res.name === 'settings') {
    if (id !== 'main') return badRequest('Settings id must be "main"');
    const [row] = await db
      .insert(res.table)
      .values({ id: 'main', ...patch } as never)
      .onConflictDoUpdate({ target: idCol, set: patch as never })
      .returning();
    return json(row);
  }

  if (Object.keys(patch).length === 0) return badRequest('Nothing to update');
  const [row] = await db.update(res.table).set(patch as never).where(eq(idCol, id)).returning();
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
  const [row] = await db.delete(res.table).where(eq(idCol, id)).returning();
  if (!row) return notFound();
  return json({ ok: true });
});
