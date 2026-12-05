'use client';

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
import { AutoplayToggle, useCarouselAutoplay } from '@/hooks/use-carousel-autoplay';

export function RoomsCarousel({ rooms }: { rooms: RoomCategory[] }) {
  const { plugins, setApi, playing, toggle, canAutoplay } = useCarouselAutoplay(4000);

  return (
    <Carousel
      opts={{ align: 'start', loop: true }}
      plugins={plugins}
      setApi={setApi}
      className="w-full"
    >
      {canAutoplay && (
        <div className="mb-3 flex justify-end">
          <AutoplayToggle playing={playing} onToggle={toggle} label="rooms slideshow" />
        </div>
      )}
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
