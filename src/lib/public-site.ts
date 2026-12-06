import 'server-only';
import { cache } from 'react';
import { getActiveCategories, getActiveHalls, getHotelSettings } from '@/server/hotel';
import { roomCategories as builtInCategories } from '@/lib/mock-data';
import type { Hall, RoomCategory } from '@/lib/types';

export const HOTEL_NAME = 'Hotel Shanti Palace';

export type HotelContact = {
  name: string;
  address: string;
  phone: string;
  email: string;
  /** 'HH:mm', or '' when not configured. */
  checkInTime: string;
  checkOutTime: string;
  taxRate: number;
  serviceChargeRate: number;
};

/** Active room categories from the database (built-in list only if the database is unreachable). */
export const getPublicCategories = cache(async (): Promise<RoomCategory[]> => {
  try {
    return await getActiveCategories();
  } catch (err) {
    console.error('Could not load room categories, using built-in list', err);
    return builtInCategories.filter((c) => c.isActive);
  }
});

/** Active event halls, in display order. Empty when none are set up (or the database is unreachable). */
export const getPublicHalls = cache(async (): Promise<Hall[]> => {
  try {
    return await getActiveHalls();
  } catch (err) {
    console.error('Could not load halls', err);
    return [];
  }
});

/** Hotel details for the public pages. Blank strings mean "not set" — callers hide those lines. */
export const getPublicContact = cache(async (): Promise<HotelContact> => {
  let row: Awaited<ReturnType<typeof getHotelSettings>> | null = null;
  try {
    row = await getHotelSettings();
  } catch (err) {
    console.error('Could not load hotel settings', err);
  }
  return {
    name: row?.hotelName?.trim() || HOTEL_NAME,
    address: row?.address?.trim() ?? '',
    phone: row?.phone?.trim() ?? '',
    email: row?.email?.trim() ?? '',
    checkInTime: row?.checkInTime?.trim() ?? '',
    checkOutTime: row?.checkOutTime?.trim() ?? '',
    taxRate: Number(row?.taxRate ?? 0) || 0,
    serviceChargeRate: Number(row?.serviceChargeRate ?? 0) || 0,
  };
});

/** Public origin of the site, for metadata, sitemap and structured data. */
export function siteUrl(): string {
  // Never read BETTER_AUTH_URL here: it is a secret env var on Netlify, and its value would end up
  // in the built HTML (canonical links, sitemap) and fail Netlify's secrets scan. `URL` is the
  // site's primary address, set by Netlify itself and not secret.
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}
