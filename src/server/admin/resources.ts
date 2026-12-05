import 'server-only';
import { getTableColumns, type Column, type Table } from 'drizzle-orm';
import * as z from 'zod';
import {
  rooms,
  roomCategories,
  guests,
  bookings,
  bills,
  maintenanceTickets,
  enquiries,
  settings,
} from '@/db/schema';

/**
 * Admin REST resources. The names match the old Firestore collection names so the admin pages
 * could be switched over with minimal changes.
 *
 * Validation is generated from the Drizzle column definitions, so the database schema is the
 * single source of truth: unknown fields, wrong types and invalid enum values are rejected.
 */
type ResourceConfig = {
  table: Table;
  /** Default ORDER BY column and direction. */
  sort: [column: string, dir: 'asc' | 'desc'];
  create: boolean;
  remove: boolean;
  /** Columns the client may never set directly (managed by the server). */
  readonly?: string[];
};

export const RESOURCES = {
  rooms: { table: rooms, sort: ['roomNumber', 'asc'], create: true, remove: true },
  roomCategories: { table: roomCategories, sort: ['name', 'asc'], create: true, remove: true },
  guests: { table: guests, sort: ['createdAt', 'desc'], create: true, remove: true },
  // Bookings are created through the `create-booking` action (guest upsert, price, room), never deleted.
  bookings: { table: bookings, sort: ['createdAt', 'desc'], create: false, remove: false },
  // Bills are created and changed only through the bill actions (`create-bill`, `update-bill`,
  // `bill-payment`), which work out every amount on the server. Every column is read-only here.
  bills: {
    table: bills,
    sort: ['generatedAt', 'desc'],
    create: false,
    remove: true,
    readonly: Object.keys(getTableColumns(bills)),
  },
  maintenanceTickets: { table: maintenanceTickets, sort: ['raisedAt', 'desc'], create: true, remove: false },
  // Enquiries are created by the public form only.
  enquiries: { table: enquiries, sort: ['submittedAt', 'desc'], create: false, remove: true },
  // Single row with id 'main'; PATCH on it upserts.
  settings: { table: settings, sort: ['id', 'asc'], create: false, remove: false },
} satisfies Record<string, ResourceConfig>;

export type ResourceName = keyof typeof RESOURCES;

export function getResource(name: string) {
  return Object.prototype.hasOwnProperty.call(RESOURCES, name)
    ? { name: name as ResourceName, ...(RESOURCES[name as ResourceName] as ResourceConfig) }
    : null;
}

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const dateTime = z
  .union([z.string(), z.date()])
  .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date')
  .transform((v) => new Date(v));

function columnSchema(col: Column): z.ZodTypeAny {
  let s: z.ZodTypeAny;
  if (col.enumValues && col.enumValues.length > 0) {
    s = z.enum(col.enumValues as [string, ...string[]]);
  } else {
    switch (col.dataType) {
      case 'string':
        s = col.columnType === 'PgDate' ? isoDay : z.string().max(20_000);
        break;
      case 'number':
        s = z.number().finite();
        break;
      case 'boolean':
        s = z.boolean();
        break;
      case 'date':
        s = dateTime;
        break;
      case 'array':
        s = z.array(z.string().max(500)).max(200);
        break;
      case 'json':
        s = z.any();
        break;
      default:
        s = z.any();
    }
  }
  return col.notNull ? s : s.nullable();
}

function shape(table: Table, readonly: string[] = []) {
  const out: Record<string, { schema: z.ZodTypeAny; required: boolean }> = {};
  for (const [key, col] of Object.entries(getTableColumns(table))) {
    if (key === 'id' || readonly.includes(key)) continue;
    out[key] = { schema: columnSchema(col), required: col.notNull && !col.hasDefault };
  }
  return out;
}

export function createSchema(cfg: ResourceConfig) {
  const fields = shape(cfg.table, cfg.readonly);
  return z.strictObject(
    Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.required ? f.schema : f.schema.optional()]))
  );
}

export function patchSchema(cfg: ResourceConfig) {
  const fields = shape(cfg.table, cfg.readonly);
  return z.strictObject(Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.schema.optional()])));
}

/** Parses a ?col=value filter using the column's type. Returns undefined for unknown columns. */
export function coerceFilter(table: Table, key: string, raw: string): unknown | undefined {
  const col = getTableColumns(table)[key];
  if (!col) return undefined;
  if (col.dataType === 'boolean') return raw === 'true';
  if (col.dataType === 'number') return Number(raw);
  return raw;
}

export const columnsOf = (table: Table) => getTableColumns(table);
