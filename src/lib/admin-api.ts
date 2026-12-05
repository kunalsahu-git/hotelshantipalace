'use client';

import useSWR, { mutate as globalMutate } from 'swr';
import { ApiError } from '@/lib/api-client';

/**
 * Client layer for the admin panel. Replaces the Firestore hooks:
 *  - `useAdminCollection` / `useAdminDoc` poll the API (SWR) instead of live listeners
 *  - `admin.*` calls the write endpoints and refreshes every admin list afterwards
 */

const KEY = '/api/admin/';
const POLL_MS = 15_000;

/** JSON has `null` where the old Firestore documents simply omitted the field. Pages expect `undefined`. */
function nullsToUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(nullsToUndefined) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = v === null ? undefined : nullsToUndefined(v);
    }
    return out as T;
  }
  return value;
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin/login')) {
      window.location.href = '/admin/login';
    }
    throw new ApiError(data?.error ?? 'Something went wrong. Please try again.', res.status);
  }
  return data as T;
}

const fetcher = async (url: string) => nullsToUndefined(await call<unknown>(url));

type ListOptions = {
  sort?: string;
  dir?: 'asc' | 'desc';
  limit?: number;
  /** Equality filters, e.g. `{ status: 'open' }`. */
  where?: Record<string, string | number | boolean | undefined>;
  /** Pass false to skip fetching (e.g. until a dependency is known). */
  enabled?: boolean;
  /** Polling interval in ms; 0 disables. */
  refreshMs?: number;
};

function listUrl(resource: string, o: ListOptions) {
  const params = new URLSearchParams();
  if (o.sort) params.set('sort', o.sort);
  if (o.dir) params.set('dir', o.dir);
  if (o.limit) params.set('limit', String(o.limit));
  for (const [k, v] of Object.entries(o.where ?? {})) if (v !== undefined) params.set(k, String(v));
  const qs = params.toString();
  return `${KEY}${resource}${qs ? `?${qs}` : ''}`;
}

/** All rows of a resource (rooms, bookings, …). `data` is `null` until first load. */
export function useAdminCollection<T>(resource: string, options: ListOptions = {}) {
  const { enabled = true, refreshMs = POLL_MS } = options;
  const { data, error, isLoading, mutate } = useSWR<T[]>(enabled ? listUrl(resource, options) : null, fetcher as never, {
    refreshInterval: refreshMs,
    revalidateOnFocus: true,
    keepPreviousData: true,
  });
  return { data: data ?? null, isLoading, error: (error as Error | undefined) ?? null, refresh: mutate };
}

/** A single row by id. `data` is `null` until loaded (or if it does not exist). */
export function useAdminDoc<T>(resource: string, id: string | null | undefined, refreshMs = POLL_MS) {
  const { data, error, isLoading, mutate } = useSWR<T>(id ? `${KEY}${resource}/${encodeURIComponent(id)}` : null, fetcher as never, {
    refreshInterval: refreshMs,
    revalidateOnFocus: true,
  });
  return { data: data ?? null, isLoading, error: (error as Error | undefined) ?? null, refresh: mutate };
}

/** Refresh every admin list/doc currently on screen. */
export const refreshAdminData = () => globalMutate((key) => typeof key === 'string' && key.startsWith(KEY));

async function write<T>(url: string, method: string, body?: unknown): Promise<T> {
  try {
    return await call<T>(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  } finally {
    void refreshAdminData();
  }
}

/** Remove client-only keys the server would reject. */
const clean = <T extends Record<string, unknown>>(data: T) => {
  const { id: _id, ...rest } = data;
  return Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
};

export const admin = {
  /** One-off read of a single row (null if it does not exist). */
  get: async <T,>(resource: string, id: string): Promise<T | null> => {
    try {
      return nullsToUndefined(await call<T>(`${KEY}${resource}/${encodeURIComponent(id)}`));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },
  /** Create a row; returns it (with its generated id). */
  create: <T = { id: string }>(resource: string, data: Record<string, unknown>) =>
    write<T>(`${KEY}${resource}`, 'POST', clean(data)),
  /** Create many rows atomically (max 500). */
  createMany: <T = { id: string }>(resource: string, rows: Record<string, unknown>[]) =>
    write<T[]>(`${KEY}${resource}`, 'POST', rows.map(clean)),
  /** Partial update. Send `null` to clear a nullable field. */
  update: <T = unknown>(resource: string, id: string, data: Record<string, unknown>) =>
    write<T>(`${KEY}${resource}/${encodeURIComponent(id)}`, 'PATCH', Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== 'id' && v !== undefined))),
  remove: (resource: string, id: string) => write<{ ok: true }>(`${KEY}${resource}/${encodeURIComponent(id)}`, 'DELETE'),

  // Multi-step operations that must succeed or fail as a whole (done in one DB transaction on the server).
  checkIn: (p: { bookingId: string; roomId: string; paymentType: 'advance' | 'paylater'; advanceAmount?: number }) =>
    write<{ ok: true; roomNumber: string; draftBillId: string | null }>(`${KEY}actions/check-in`, 'POST', p),
  checkOut: (bookingId: string) =>
    write<{ ok: true; hasDraftBill: boolean }>(`${KEY}actions/check-out`, 'POST', { bookingId }),
  cancelBooking: (bookingId: string) => write<{ ok: true }>(`${KEY}actions/cancel-booking`, 'POST', { bookingId }),
  /** Pass `allowOverbooking: true` to extend even when the extra nights are already sold (server answers 409 otherwise). */
  extendStay: (bookingId: string, newCheckOut: string, opts?: { allowOverbooking?: boolean }) =>
    write<{ ok: true }>(`${KEY}actions/extend-stay`, 'POST', { bookingId, newCheckOut, ...opts }),
  createBooking: (p: {
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    numberOfGuests: number;
    categoryId: string;
    checkIn: string;
    checkOut: string;
    specialRequests?: string;
    bookingType: 'advance' | 'walkin';
    instantRoomId?: string;
    /** Staff override: skip the availability / occupancy checks (server answers 409 / 400 otherwise). */
    allowOverbooking?: boolean;
  }) => write<{ id: string; roomNumber: string | null }>(`${KEY}actions/create-booking`, 'POST', p),
  /** Generate a bill; the server works out every amount from the booking and Settings. */
  createBill: (p: {
    bookingId: string;
    extraCharges: { name: string; amount: number }[];
    discountType: 'none' | 'percentage' | 'fixed';
    discountValue: number;
  }) => write<{ id: string }>(`${KEY}actions/create-bill`, 'POST', p),
  /** Edit a draft bill's extras / discount, optionally finalising it at checkout. */
  updateBill: (p: {
    billId: string;
    extraCharges: { name: string; amount: number }[];
    discountType: 'none' | 'percentage' | 'fixed';
    discountValue: number;
    finalize?: { paymentStatus: 'paid' | 'partial'; paymentMethod: 'cash' | 'card' | 'upi' | 'other'; amountNow?: number };
  }) => write<{ ok: true; totalAmount: number }>(`${KEY}actions/update-bill`, 'POST', p),
  /** Record a payment on a finalised bill, or void it. */
  payBill: (p: { billId: string; paymentStatus: 'paid' | 'partial'; paymentMethod: 'cash' | 'card' | 'upi' | 'other'; paidAmount?: number }) =>
    write<{ ok: true }>(`${KEY}actions/bill-payment`, 'POST', { action: 'pay', ...p }),
  voidBill: (billId: string) => write<{ ok: true }>(`${KEY}actions/bill-payment`, 'POST', { action: 'void', billId }),
  /** Raise a maintenance ticket; the room goes to maintenance unless a guest is in it. */
  createTicket: (p: {
    roomId: string;
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    notes?: string;
  }) => write<{ id: string }>(`${KEY}actions/create-ticket`, 'POST', p),
  /** `roomFreed` is true when resolving this ticket put the room back into service (it is now "dirty"). */
  setTicketStatus: (ticketId: string, status: 'open' | 'in_progress' | 'resolved') =>
    write<{ ok: true; roomFreed: boolean }>(`${KEY}actions/ticket-status`, 'POST', { ticketId, status }),
};
