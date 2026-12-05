'use client';

import { useMemo } from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { SafeImage } from '@/components/safe-image';
import { AutoplayToggle, useCarouselAutoplay } from '@/hooks/use-carousel-autoplay';
import type { RoomCategory } from '@/lib/types';

interface RoomGalleryProps {
  room: RoomCategory;
}

export function RoomGallery({ room }: RoomGalleryProps) {
  const { plugins, setApi, playing, toggle, canAutoplay } = useCarouselAutoplay(4000);

  // Main photo first, no repeats, and always at least one slide (which falls back to a placeholder).
  const photos = useMemo(() => {
    const seen = new Set<string>();
    const list: { url: string; hint: string }[] = [];
    for (const p of [{ url: room.photoUrl, hint: room.imageHint }, ...(room.gallery ?? [])]) {
      const url = (p?.url ?? '').trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      list.push({ url, hint: p.hint ?? '' });
    }
    return list.length > 0 ? list : [{ url: '', hint: '' }];
  }, [room.photoUrl, room.imageHint, room.gallery]);

  return (
    <Carousel
      opts={{ loop: photos.length > 1 }}
      plugins={photos.length > 1 ? plugins : []}
      setApi={setApi}
      className="w-full mb-8 rounded-lg overflow-hidden shadow-lg relative"
    >
      <CarouselContent>
        {photos.map((photo, index) => (
          <CarouselItem key={`${photo.url}-${index}`} aria-label={`Photo ${index + 1} of ${photos.length}`}>
            <div className="relative aspect-[16/10] w-full">
              <SafeImage
                src={photo.url}
                alt={`${room.name}, photo ${index + 1} of ${photos.length}`}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 66vw"
                priority={index === 0}
                data-ai-hint={photo.hint}
              />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      {photos.length > 1 && (
        <>
          <CarouselPrevious className="absolute left-4 top-1/2 -translate-y-1/2 z-10" />
          <CarouselNext className="absolute right-4 top-1/2 -translate-y-1/2 z-10" />
        </>
      )}
      {canAutoplay && photos.length > 1 && (
        <AutoplayToggle playing={playing} onToggle={toggle} label="photo slideshow" className="absolute right-3 top-3 z-10" />
      )}
    </Carousel>
  );
}
