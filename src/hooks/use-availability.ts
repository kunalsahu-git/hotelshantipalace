'use client';

import { useEffect, useState } from 'react';

export type AvailabilityState = 'idle' | 'loading' | 'available' | 'unavailable' | 'unknown';

/**
 * Asks GET /api/availability whether `rooms` rooms of a category are free for the dates.
 * Dates are 'yyyy-MM-dd'. If the request fails the answer is 'unknown' (never blocks the guest).
 */
export function useAvailability(args: {
  categoryId: string;
  checkIn?: string;
  checkOut?: string;
  rooms: number;
}): { state: AvailabilityState; available: number | null } {
  const { categoryId, checkIn, checkOut, rooms } = args;
  const [result, setResult] = useState<{ key: string; state: AvailabilityState; available: number | null } | null>(null);

  const key = checkIn && checkOut && checkIn < checkOut ? `${categoryId}|${checkIn}|${checkOut}|${rooms}` : '';

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({ categoryId, checkIn: checkIn!, checkOut: checkOut!, rooms: String(rooms) });
        const res = await fetch(`/api/availability?${qs.toString()}`, { signal: controller.signal, cache: 'no-store' });
        const data = res.ok ? await res.json().catch(() => null) : null;
        if (controller.signal.aborted) return;
        if (data && typeof data.ok === 'boolean') {
          setResult({
            key,
            state: data.ok ? 'available' : 'unavailable',
            available: typeof data.available === 'number' ? data.available : null,
          });
        } else {
          setResult({ key, state: 'unknown', available: null });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ key, state: 'unknown', available: null });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, categoryId, checkIn, checkOut, rooms]);

  if (!key) return { state: 'idle', available: null };
  if (!result || result.key !== key) return { state: 'loading', available: null };
  return { state: result.state, available: result.available };
}
