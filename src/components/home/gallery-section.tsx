'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ImageGallery } from '@/components/about/image-gallery';
import type { CarouselApi } from '@/components/ui/carousel';
import type { ImagePlaceholder } from '@/lib/placeholder-images';

export function GallerySection({ images }: { images: (ImagePlaceholder | undefined)[] }) {
  const [galleryApi, setGalleryApi] = useState<CarouselApi>();

  return (
    <>
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-4xl md:text-5xl font-bold text-foreground text-balance">
          A Glimpse of Shanti
        </h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full"
            aria-label="Previous photos"
            onClick={() => galleryApi?.scrollPrev()}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full"
            aria-label="Next photos"
            onClick={() => galleryApi?.scrollNext()}
          >
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <ImageGallery images={images} onApiReady={setGalleryApi} />
    </>
  );
}
