/** Small formatting/date helpers for the public site. Safe on both client and server. */
import { format, isValid, parseISO } from 'date-fns';
import { computeBill } from './billing';
import { dayToLocalDate, hotelToday } from './hotel-time';

/** ₹1,800 — Indian digit grouping everywhere. */
export const formatINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** '14:00' -> '2:00 PM'. Returns null for anything that is not HH:mm. */
export function formatClockTime(t?: string | null): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((t ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
}

/** A Date from a calendar as 'yyyy-MM-dd'. */
export const toDay = (d: Date) => format(d, 'yyyy-MM-dd');

/** Earliest bookable date: today on the hotel's calendar (not the browser's), as a local midnight Date. */
export const minBookableDate = () => dayToLocalDate(hotelToday());

/** A ?checkin= style param -> Date, or undefined if missing, malformed or already in the past. */
export function parseDayParam(value: string | null | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = parseISO(value);
  if (!isValid(d)) return undefined;
  return value < hotelToday() ? undefined : dayToLocalDate(value);
}

/** An integer search param clamped to [min, max]; `fallback` when missing/garbage. */
export function parseIntParam(value: string | null | undefined, min: number, max: number, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const MAX_ROOMS_PER_BOOKING = 5;

/** Guests that fit: rooms x per-room capacity. */
export const capacityFor = (maxOccupancy: number, rooms: number) => Math.max(1, maxOccupancy) * Math.max(1, rooms);

/** Short, human-friendly booking reference. */
export const shortReference = (id: string) => id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase();

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const mapEmbedUrl = (address: string) =>
  `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;

/** 'dd MMM yyyy' style date for the hotel's guests, e.g. '05 Dec 2026'. */
export const formatDate = (d: Date) => format(d, 'dd MMM yyyy');

export type Pricing = { taxRate: number; serviceChargeRate: number };

/** Whole nights between two local dates (calendar days, DST-safe). */
export function nightsBetween(checkIn: Date, checkOut: Date): number {
  const a = Date.UTC(checkIn.getFullYear(), checkIn.getMonth(), checkIn.getDate());
  const b = Date.UTC(checkOut.getFullYear(), checkOut.getMonth(), checkOut.getDate());
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/** Estimated price of a stay using the hotel's own bill arithmetic (service charge, then GST). */
export function estimateStay(basePrice: number, nights: number, rooms: number, pricing: Pricing) {
  const roomCharges = basePrice * nights * rooms;
  const bill = computeBill({ roomCharges, taxRate: pricing.taxRate, serviceChargeRate: pricing.serviceChargeRate });
  return {
    roomCharges,
    serviceChargeAmount: bill.serviceChargeAmount,
    taxAmount: bill.taxAmount,
    total: bill.totalAmount,
    hasExtras: bill.serviceChargeAmount > 0 || bill.taxAmount > 0,
  };
}
