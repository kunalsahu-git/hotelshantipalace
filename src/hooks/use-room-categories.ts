'use client';

import { useMemo } from 'react';
import { useAdminCollection } from '@/lib/admin-api';
import { roomCategories as builtInCategories } from '@/lib/mock-data';
import type { RoomCategory } from '@/lib/types';

/** Admin view of room categories: the database rows, or the built-in set until any are saved. */
export function useRoomCategories(): { categories: RoomCategory[]; isLoading: boolean } {
  const { data, isLoading } = useAdminCollection<RoomCategory>('roomCategories', { refreshMs: 60_000 });
  const categories = useMemo(() => (data && data.length > 0 ? data : builtInCategories), [data]);
  return { categories, isLoading };
}
