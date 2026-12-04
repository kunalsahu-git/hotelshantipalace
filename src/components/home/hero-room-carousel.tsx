'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Autoplay from 'embla-carousel-autoplay';
import { Card, CardContent } from '@/components/ui/card';
import { Carousel, CarouselContent, CarouselItem } from '@/components/ui/carousel';
import type { RoomCategory } from '@/lib/types';

export function HeroRoomCarousel({ rooms }: { rooms: RoomCategory[] }) {
  const plugin = useMemo(() => Autoplay({ delay: 5000, stopOnInteraction: true }), []);

  return (
    <Carousel
      opts={{ loop: true }}
      plugins={[plugin]}
      className="w-full"
      onMouseEnter={plugin.stop}
      onMouseLeave={plugin.reset}
    >
      <CarouselContent>
        {rooms.map((category) => (
          <CarouselItem key={category.id}>
            <Link href={`/rooms/${category.id}`}>
              <Card className="rounded-2xl overflow-hidden backdrop-blur-sm bg-black/20 border-white/20">
                <div className="relative h-40 w-full">
                  <Image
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
                    <p className="text-2xl font-bold">₹{category.basePrice}</p>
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
