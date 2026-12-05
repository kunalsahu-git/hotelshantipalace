'use client';

import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Carousel, CarouselContent, CarouselItem } from '@/components/ui/carousel';
import type { RoomCategory } from '@/lib/types';
import { SafeImage } from '@/components/safe-image';
import { AutoplayToggle, useCarouselAutoplay } from '@/hooks/use-carousel-autoplay';
import { formatINR } from '@/lib/format';

export function HeroRoomCarousel({ rooms }: { rooms: RoomCategory[] }) {
  const { plugins, setApi, playing, toggle, canAutoplay } = useCarouselAutoplay(5000);

  return (
    <Carousel
      opts={{ loop: true }}
      plugins={plugins}
      setApi={setApi}
      className="w-full"
    >
      {canAutoplay && (
        <AutoplayToggle playing={playing} onToggle={toggle} label="room slideshow" className="absolute right-2 top-2 z-10" />
      )}
      <CarouselContent>
        {rooms.map((category) => (
          <CarouselItem key={category.id}>
            <Link href={`/rooms/${category.id}`}>
              <Card className="rounded-2xl overflow-hidden backdrop-blur-sm bg-black/20 border-white/20">
                <div className="relative h-40 w-full">
                  <SafeImage
                    src={category.photoUrl}
                    alt={category.name}
                    fill
                    className="object-cover"
                    sizes="288px"
                    data-ai-hint={category.imageHint}
                  />
                </div>
                <CardContent className="p-4 flex justify-between items-center text-white">
                  <div>
                    <p className="font-bold">{category.name}</p>
                    <p className="text-sm">View Details</p>
                  </div>
                  <div className="text-right flex-shrink-0 pl-2">
                    <p className="text-2xl font-bold">{formatINR(category.basePrice)}</p>
                    <p className="text-xs">per night</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
