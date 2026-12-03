/**
 * Turns a Firestore document into a Postgres row, driven by the Drizzle schema.
 * Pure functions only (no Firebase or database access) so they can be tested with plain objects.
 */
import { getTableColumns, type Column, type Table } from 'drizzle-orm';

export type RawDoc = Record<string, unknown>;

/** Firestore field name → Postgres column, where they differ. */
const ALIASES: Record<string, Record<string, string[]>> = {
  settings: { logoUrl: ['logoURL'] },
  // An earlier version of the booking form used different field names.
  bookings: {
    guestName: ['fullName'],
    guestPhone: ['phone'],
    guestEmail: ['email'],
    numberOfGuests: ['guests'],
    categoryId: ['roomTypeId'],
    categoryName: ['roomTypeName'],
  },
};

const IST_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Accepts a Firestore Timestamp, {seconds}/{_seconds}, Date, ISO string or epoch millis. */
export function toDate(v: unknown): Date | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === 'object') {
    const o = v as { toDate?: () => Date; seconds?: number; _seconds?: number; nanoseconds?: number; _nanoseconds?: number };
    if (typeof o.toDate === 'function') return toDate(o.toDate());
    const s = o.seconds ?? o._seconds;
    if (typeof s === 'number') return new Date(s * 1000 + Math.floor((o.nanoseconds ?? o._nanoseconds ?? 0) / 1e6));
    return null;
  }
  const d = new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 'YYYY-MM-DD' from a date string or timestamp. */
export function toDay(v: unknown): string | null {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = toDate(v);
  return d ? IST_DAY.format(d) : null;
}

/** Deep-converts Timestamp-like values to ISO strings so JSON columns and dumps stay plain. */
export function plain(v: unknown): unknown {
  if (v == null) return v;
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v === 'object') {
    const asDate = (v as { toDate?: unknown }).toDate || v instanceof Date || '_seconds' in (v as object) ? toDate(v) : null;
    if (asDate) return asDate.toISOString();
    return Object.fromEntries(Object.entries(v as RawDoc).map(([k, val]) => [k, plain(val)]));
  }
  return v;
}

function pick(raw: RawDoc, table: string, key: string): unknown {
  if (raw[key] !== undefined) return raw[key];
  for (const alias of ALIASES[table]?.[key] ?? []) if (raw[alias] !== undefined) return raw[alias];
  return undefined;
}

type Converted = { ok: true; value: unknown } | { ok: false; reason: string };

function convert(col: Column, v: unknown): Converted {
  if (col.enumValues && col.enumValues.length > 0) {
    return col.enumValues.includes(String(v)) ? { ok: true, value: String(v) } : { ok: false, reason: `"${String(v)}" is not one of ${col.enumValues.join('/')}` };
  }
  switch (col.dataType) {
    case 'string': {
      if (col.columnType === 'PgDate') {
        const day = toDay(v);
        return day ? { ok: true, value: day } : { ok: false, reason: `invalid date ${JSON.stringify(v)}` };
      }
      return { ok: true, value: String(v) };
    }
    case 'number': {
      const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
      return Number.isFinite(n) ? { ok: true, value: col.columnType === 'PgInteger' ? Math.round(n) : n } : { ok: false, reason: `not a number: ${JSON.stringify(v)}` };
    }
    case 'boolean':
      return { ok: true, value: v === true || v === 'true' };
    case 'date': {
      const d = toDate(v);
      return d ? { ok: true, value: d } : { ok: false, reason: `invalid timestamp ${JSON.stringify(v)}` };
    }
    case 'array':
      return Array.isArray(v) ? { ok: true, value: v.map(String) } : { ok: false, reason: 'expected a list' };
    case 'json':
      return { ok: true, value: plain(v) };
    default:
      return { ok: true, value: v };
  }
}

export type TransformResult =
  | { ok: true; row: Record<string, unknown>; warnings: string[] }
  | { ok: false; reasons: string[] };

/**
 * `fallbacks` supplies values for required columns that are missing in the source document
 * (e.g. a booking with no `numberOfNights` that can be computed from its dates).
 */
export function transformDoc(
  tableName: string,
  table: Table,
  id: string,
  raw: RawDoc,
  fallbacks: Record<string, unknown> = {}
): TransformResult {
  const row: Record<string, unknown> = {};
  const warnings: string[] = [];
  const reasons: string[] = [];

  for (const [key, col] of Object.entries(getTableColumns(table))) {
    if (key === 'id') {
      row.id = id;
      continue;
    }
    let v = pick(raw, tableName, key);
    if (v === undefined || v === null) v = undefined;

    if (v !== undefined) {
      const c = convert(col, v);
      if (c.ok) {
        row[key] = c.value;
        continue;
      }
      // A bad value in an optional or defaulted column is dropped with a warning; in a required one it fails the row.
      if (col.notNull && !col.hasDefault && fallbacks[key] === undefined) {
        reasons.push(`${key}: ${c.reason}`);
        continue;
      }
      warnings.push(`${key}: ${c.reason} (ignored)`);
    }

    // Missing (or ignored) value
    if (fallbacks[key] !== undefined) row[key] = fallbacks[key];
    else if (col.notNull && !col.hasDefault) reasons.push(`${key}: missing`);
    // otherwise leave it out: nullable columns become NULL, defaulted ones use the default
  }

  return reasons.length ? { ok: false, reasons } : { ok: true, row, warnings };
}
