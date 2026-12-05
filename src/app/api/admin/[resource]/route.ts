import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, handle, json, notFound, readJson } from '@/server/http';
import { coerceFilter, columnOf, createSchema, getResource } from '@/server/admin/resources';
import { checkCreate } from '@/server/admin/rules';

type Ctx = { params: Promise<{ resource: string }> };

const MAX_ROWS = 5000;

/**
 * GET /api/admin/<resource>?sort=col&dir=desc&limit=500&<column>=<value>
 * Lists rows (admin only). Any other query parameter that names a column is an equality filter.
 */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const res = getResource((await params).resource);
  if (!res) return notFound('Unknown resource');

  const url = new URL(req.url);
  const [defCol, defDir] = res.sort;
  const sortKey = url.searchParams.get('sort') ?? defCol;
  const dir = (url.searchParams.get('dir') ?? defDir) === 'asc' ? asc : desc;
  const sortCol = columnOf(res.table, sortKey);
  if (!sortCol) return badRequest('Invalid sort column');

  const filters = [];
  for (const [key, raw] of url.searchParams) {
    if (['sort', 'dir', 'limit'].includes(key)) continue;
    const col = columnOf(res.table, key);
    if (!col) return badRequest(`Unknown filter: ${key}`);
    const value = coerceFilter(res.table, key, raw);
    if (value === undefined) return badRequest(`Invalid value for filter ${key}`);
    filters.push(eq(col, value));
  }

  const limit = Math.min(Math.max(1, Math.floor(Number(url.searchParams.get('limit'))) || MAX_ROWS), MAX_ROWS);
  const rows = await db
    .select()
    .from(res.table)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(dir(sortCol))
    .limit(limit);

  return json(rows, { headers: { 'Cache-Control': 'no-store' } });
});

/** POST /api/admin/<resource> — create one row, or an array of rows (bulk, atomic). */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const res = getResource((await params).resource);
  if (!res) return notFound('Unknown resource');
  if (!res.create) return badRequest('This resource cannot be created here');

  const schema = createSchema(res);
  const body = await readJson(req, 500_000);
  const isBulk = Array.isArray(body);
  const items = (isBulk ? (body as unknown[]).slice(0, 500) : [body]).map((b) => schema.parse(b));

  for (const item of items) checkCreate(res.name, item as Record<string, unknown>);

  const created = await db.transaction(async (tx) => tx.insert(res.table).values(items as never[]).returning());
  return json(isBulk ? created : created[0], { status: 201 });
});
