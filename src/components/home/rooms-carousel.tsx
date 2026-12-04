'use client';

import { useMemo } from 'react';
import Autoplay from 'embla-carousel-autoplay';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselDots,
} from '@/components/ui/carousel';
import { RoomCategoryCard } from '@/components/room-category-card';
import type { RoomCategory } from '@/lib/types';

export function RoomsCarousel({ rooms }: { rooms: RoomCategory[] }) {
  const roomsPlugin = useMemo(() => Autoplay({ delay: 4000, stopOnInteraction: true }), []);

  return (
    <Carousel
      opts={{ align: 'start', loop: true }}
      plugins={[roomsPlugin]}
      onMouseEnter={roomsPlugin.stop}
      onMouseLeave={roomsPlugin.reset}
      className="w-full"
    >
      <CarouselContent className="-ml-4">
        {rooms.map((category) => (
          <CarouselItem key={category.id} className="pl-4 basis-[85%] sm:basis-1/2 lg:basis-1/3">
            <div className="h-full">
              <RoomCategoryCard category={category} />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="-left-5 shadow-md" />
      <CarouselNext className="-right-5 shadow-md" />
      <CarouselDots />
    </Carousel>
  );
}
