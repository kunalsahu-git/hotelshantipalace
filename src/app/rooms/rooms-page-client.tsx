'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { RoomResultCard } from '@/components/room-result-card';
import { RoomsFilterBar, type RoomFilters } from '@/components/rooms-filter-bar';
import type { RoomCategory } from '@/lib/types';
import {
  MAX_ROOMS_PER_BOOKING,
  capacityFor,
  parseDayParam,
  parseIntParam,
  toDay,
  type Pricing,
} from '@/lib/format';

type Props = { allRooms: RoomCategory[]; pricing: Pricing };

/** The URL is the single source of truth: nav links, the home booking bar and the filter bar all just change it. */
export function RoomsPageClient(props: Props) {
  const searchParams = useSearchParams();
  // Remount when the query changes so the filter bar's draft state always matches the URL.
  return <RoomsResults key={searchParams.toString()} {...props} />;
}

function RoomsResults({ allRooms, pricing }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(() => {
    const checkIn = parseDayParam(searchParams.get('checkin'));
    let checkOut = parseDayParam(searchParams.get('checkout'));
    if (!checkIn || (checkOut && checkOut <= checkIn)) checkOut = undefined;
    const requestedType = searchParams.get('roomType') ?? searchParams.get('category') ?? 'all';
    return {
      checkIn,
      checkOut,
      guests: parseIntParam(searchParams.get('guests'), 1, 10, 2),
      rooms: parseIntParam(searchParams.get('rooms'), 1, MAX_ROOMS_PER_BOOKING, 1),
      roomType: allRooms.some((r) => r.id === requestedType) ? requestedType : 'all',
    };
  }, [searchParams, allRooms]);

  const handleSearch = (next: RoomFilters) => {
    const params = new URLSearchParams();
    if (next.checkIn) params.set('checkin', toDay(next.checkIn));
    if (next.checkOut) params.set('checkout', toDay(next.checkOut));
    params.set('guests', next.guests);
    params.set('rooms', next.rooms);
    if (next.roomType !== 'all') params.set('roomType', next.roomType);
    router.replace(`/rooms?${params.toString()}`, { scroll: false });
  };

  const visibleRooms = allRooms.filter(
    (room) =>
      (filters.roomType === 'all' || room.id === filters.roomType) &&
      capacityFor(room.maxOccupancy, filters.rooms) >= filters.guests
  );

  return (
    <div className="space-y-12">
      <RoomsFilterBar
        categories={allRooms}
        onSearch={handleSearch}
        initialValues={{
          checkInDate: filters.checkIn,
          checkOutDate: filters.checkOut,
          guests: String(filters.guests),
          rooms: String(filters.rooms),
          roomType: filters.roomType,
        }}
      />
      <div className="grid grid-cols-1 gap-8" aria-live="polite">
        {visibleRooms.length > 0 ? (
          visibleRooms.map((room) => (
            <RoomResultCard
              key={room.id}
              category={room}
              checkInDate={filters.checkIn}
              checkOutDate={filters.checkOut}
              guests={filters.guests}
              rooms={filters.rooms}
              pricing={pricing}
            />
          ))
        ) : (
          <p className="text-center text-muted-foreground col-span-full">
            {allRooms.length === 0
              ? 'Rooms are not available to view right now. Please contact us to book.'
              : `No room type fits ${filters.guests} guest${filters.guests > 1 ? 's' : ''} in ${filters.rooms} room${filters.rooms > 1 ? 's' : ''}. Try adding a room or changing your filters.`}
          </p>
        )}
      </div>
    </div>
  );
}
