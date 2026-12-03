'use client';

import { useEffect, useState } from 'react';
import { getJson } from '@/lib/api-client';
import { roomCategories as builtInCategories } from '@/lib/mock-data';
import type { RoomCategory } from '@/lib/types';

/** Bookable room categories for the public site (served by /api/room-categories, cached at the edge). */
export function usePublicRoomCategories(): { categories: RoomCategory[]; isLoading: boolean } {
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getJson<RoomCategory[]>('/api/room-categories')
      .then((data) => !cancelled && setCategories(data))
      // If the API is unreachable, still let guests book from the built-in list.
      .catch(() => !cancelled && setCategories(builtInCategories.filter((c) => c.isActive)))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return { categories, isLoading };
}
