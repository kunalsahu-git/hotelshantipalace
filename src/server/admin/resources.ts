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
  halls,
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

export const BOOKING_EDITABLE = [
  'guestName',
  'guestPhone',
  'guestEmail',
  'numberOfGuests',
  'numberOfRooms',
  'specialRequests',
  'checkIn',
  'checkOut',
  'earlyCheckIn',
  'lateCheckOut',
  'additionalGuests',
  'status',
];

export const RESOURCES = {
  // currentBookingId is owned by check-in / check-out / cancel; staff can't point a room at a booking.
  rooms: { table: rooms, sort: ['roomNumber', 'asc'], create: true, remove: true, readonly: ['currentBookingId'] },
  roomCategories: { table: roomCategories, sort: ['name', 'asc'], create: true, remove: true },
  guests: { table: guests, sort: ['createdAt', 'desc'], create: true, remove: true },
  // Bookings are created through the `create-booking` action (guest upsert, price, room), never deleted.
  // Only the fields in BOOKING_EDITABLE can be patched; everything else (price, room, nights, payment…)
  // is worked out by the server. `status` is accepted only for reserved -> no_show (see rules.ts).
  bookings: {
    table: bookings,
    sort: ['createdAt', 'desc'],
    create: false,
    remove: false,
    readonly: Object.keys(getTableColumns(bookings)).filter((k) => k !== 'id' && !BOOKING_EDITABLE.includes(k)),
  },
  // Bills are created and changed only through the bill actions (`create-bill`, `update-bill`,
  // `bill-payment`), which work out every amount on the server. Every column is read-only here.
  bills: {
    table: bills,
    sort: ['generatedAt', 'desc'],
    create: false,
    remove: true,
    readonly: Object.keys(getTableColumns(bills)),
  },
  // Raised via the `create-ticket` action; status changes go through `ticket-status` so the room is
  // freed correctly. Only the descriptive fields can be edited here.
  maintenanceTickets: {
    table: maintenanceTickets,
    sort: ['raisedAt', 'desc'],
    create: false,
    remove: false,
    readonly: ['roomId', 'roomNumber', 'status', 'raisedBy', 'raisedAt', 'resolvedAt', 'resolvedBy'],
  },
  // Enquiries are created by the public form only.
  halls: { table: halls, sort: ['sortOrder', 'asc'], create: true, remove: true },
  enquiries: { table: enquiries, sort: ['submittedAt', 'desc'], create: false, remove: true },
  // Single row with id 'main'; PATCH on it upserts.
  settings: { table: settings, sort: ['id', 'asc'], create: false, remove: false },
} satisfies Record<string, ResourceConfig>;

export type ResourceName = keyof typeof RESOURCES;

export function getResource(name: string) {
  return Object.hasOwn(RESOURCES, name)
    ? { name: name as ResourceName, ...(RESOURCES[name as ResourceName] as ResourceConfig) }
    : null;
}

/** A real calendar day (rejects 2025-02-31, which a bare YYYY-MM-DD regex lets through). */
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, 'Not a real calendar date');
const dateTime = z
  .union([z.string(), z.date()])
  .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date')
  .transform((v) => new Date(v));

const money = z.number().finite().min(0).max(1_000_000_000);
const text = (max: number) => z.string().trim().max(max);

/** Percentages. */
const RATE_KEYS = new Set(['taxRate', 'serviceChargeRate']);
/** Sensible [min, max] for integer columns; others default to 0..1,000,000. */
const INT_RANGES: Record<string, [number, number]> = {
  maxOccupancy: [1, 50],
  age: [0, 120],
  numberOfGuests: [1, 100],
  numberOfRooms: [1, 50],
  numberOfNights: [0, 3650],
  totalStays: [0, 100_000],
};
const LONG_TEXT_KEYS = new Set(['description', 'notes', 'message', 'specialRequests', 'address']);

/** Shapes of the jsonb columns, by column key. */
const JSON_SHAPES: Record<string, z.ZodTypeAny> = {
  extraCharges: z.array(z.object({ name: text(100).min(1), amount: money }).strict()).max(100),
  additionalGuests: z
    .array(z.record(z.string().max(100), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])))
    .max(20),
  seasonalPricing: z
    .array(
      z
        .object({
          name: text(100).min(1),
          startDate: isoDay,
          endDate: isoDay,
          multiplier: z.number().finite().min(0.1).max(10),
        })
        .strict()
        .refine((r) => r.startDate <= r.endDate, { message: 'End date must not be before start date', path: ['endDate'] })
    )
    .max(50),
  gallery: z.array(z.object({ url: text(2000).min(1), hint: text(200).default('') }).strict()).max(50),
};

function columnSchema(key: string, col: Column): z.ZodTypeAny {
  let s: z.ZodTypeAny;
  if (col.enumValues && col.enumValues.length > 0) {
    s = z.enum(col.enumValues as [string, ...string[]]);
  } else {
    switch (col.dataType) {
      case 'string': {
        if (col.columnType === 'PgDate') {
          s = isoDay;
        } else {
          const max = LONG_TEXT_KEYS.has(key) ? 5000 : /Url$/.test(key) ? 2000 : 500;
          // Required text without a default must not be blank.
          s = col.notNull && !col.hasDefault ? text(max).min(1) : text(max);
        }
        break;
      }
      case 'number': {
        if (col.columnType === 'PgInteger') {
          const [min, max] = Object.hasOwn(INT_RANGES, key) ? INT_RANGES[key] : [0, 1_000_000];
          s = z.number().int().min(min).max(max);
        } else if (RATE_KEYS.has(key)) {
          s = z.number().finite().min(0).max(100);
        } else {
          s = money;
        }
        break;
      }
      case 'boolean':
        s = z.boolean();
        break;
      case 'date':
        s = dateTime;
        break;
      case 'array':
        s = z.array(text(500)).max(200);
        break;
      case 'json':
        s = Object.hasOwn(JSON_SHAPES, key) ? JSON_SHAPES[key] : z.any();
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
    out[key] = { schema: columnSchema(key, col), required: col.notNull && !col.hasDefault };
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

/**
 * Parses a ?col=value filter using the column's type. Returns undefined for unknown columns and for
 * values that don't fit the column (so they become a 400 instead of a database error).
 */
export function coerceFilter(table: Table, key: string, raw: string): unknown | undefined {
  const cols = getTableColumns(table);
  if (!Object.hasOwn(cols, key)) return undefined;
  const col = cols[key];
  if (col.enumValues && col.enumValues.length > 0) return col.enumValues.includes(raw) ? raw : undefined;
  switch (col.dataType) {
    case 'boolean':
      return raw === 'true' ? true : raw === 'false' ? false : undefined;
    case 'number': {
      const n = Number(raw);
      return raw.trim() !== '' && Number.isFinite(n) ? n : undefined;
    }
    case 'date': {
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? undefined : d;
    }
    case 'string':
      return col.columnType === 'PgDate' && !isoDay.safeParse(raw).success ? undefined : raw;
    default:
      return raw;
  }
}

export const columnsOf = (table: Table) => getTableColumns(table);

/** A column of the table by key, own properties only (so `constructor`, `__proto__`… are not columns). */
export function columnOf(table: Table, key: string): Column | undefined {
  const cols = getTableColumns(table);
  return Object.hasOwn(cols, key) ? cols[key] : undefined;
}
