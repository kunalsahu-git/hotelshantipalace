'use client';

import { Star } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselDots,
} from '@/components/ui/carousel';
import { AutoplayToggle, useCarouselAutoplay } from '@/hooks/use-carousel-autoplay';

export type Testimonial = {
  name: string;
  rating: number;
  review: string;
  avatar?: string;
  avatarHint?: string;
};

export function TestimonialsCarousel({ testimonials }: { testimonials: Testimonial[] }) {
  const { plugins, setApi, playing, toggle, canAutoplay } = useCarouselAutoplay(7000);

  return (
    <Carousel
      opts={{ align: 'start', loop: true }}
      plugins={plugins}
      setApi={setApi}
      className="w-full"
    >
      {canAutoplay && (
        <div className="mb-3 flex justify-end">
          <AutoplayToggle playing={playing} onToggle={toggle} label="testimonials slideshow" />
        </div>
      )}
      <CarouselContent className="-ml-4">
        {testimonials.map((testimonial, index) => (
          <CarouselItem key={index} className="pl-4 basis-[85%] md:basis-1/2 lg:basis-1/3">
            <div className="p-2 h-full">
              <Card className="bg-card border-border shadow-lg h-full flex flex-col">
                <CardHeader>
                  <div className="flex items-center gap-4">
                    {testimonial.avatar && (
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={testimonial.avatar} alt={testimonial.name} loading="lazy" data-ai-hint={testimonial.avatarHint} />
                        <AvatarFallback>{testimonial.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                    )}
                    <div>
                      <CardTitle className="text-xl">{testimonial.name}</CardTitle>
                      <div className="flex text-primary mt-1">
                        {Array.from({ length: testimonial.rating }, (_, i) => (
                          <Star key={i} className="w-5 h-5 fill-current" />
                        ))}
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-grow">
                  <p className="text-muted-foreground italic">&ldquo;{testimonial.review}&rdquo;</p>
                </CardContent>
              </Card>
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
