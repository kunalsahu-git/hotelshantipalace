'use client';

import Image from 'next/image';
import { Carousel, CarouselContent, CarouselItem } from '@/components/ui/carousel';
import { AutoplayToggle, useCarouselAutoplay } from '@/hooks/use-carousel-autoplay';

const ads = [
  {
    img: '/pehnava/traditional-dress.jpg',
    tag: 'Exclusive Fashion Partner',
    headline: 'Pehnava By Neha',
    sub: "Traditional & Modern Women's Wear · Boutique Collections · Accessories",
    color: 'from-rose-950/90 via-rose-900/75 to-pink-800/50',
  },
  {
    img: '/pehnava/accessories.jpg',
    tag: 'Now Available at Hotel Shanti Palace',
    headline: 'Ethnic to Contemporary — All in One Boutique',
    sub: 'Sarees · Suits · Kurtis · Jewellery & Accessories · Pehnava By Neha',
    color: 'from-fuchsia-950/90 via-fuchsia-900/75 to-purple-800/50',
  },
  {
    img: '/pehnava/red-handbag.jpg',
    tag: "Women's Fashion Boutique",
    headline: 'Dress to Impress with Pehnava By Neha',
    sub: 'Curated collections for every occasion — weddings, festivals, everyday elegance',
    color: 'from-amber-950/90 via-amber-900/75 to-orange-800/50',
  },
];

export function AdBannerCarousel() {
  const { plugins, setApi, playing, toggle, canAutoplay } = useCarouselAutoplay(4000);

  return (
    <Carousel opts={{ loop: true, align: 'center' }} plugins={plugins} setApi={setApi} className="w-full">
      {canAutoplay && (
        <AutoplayToggle playing={playing} onToggle={toggle} label="promotions slideshow" className="absolute left-1 top-1 z-10 h-6 w-6" />
      )}
      <CarouselContent>
        {ads.map((ad, i) => (
          <CarouselItem key={i}>
            <div className="relative w-full overflow-hidden rounded-lg h-[72px] sm:h-[90px]">
              <Image
                src={ad.img}
                alt={ad.headline}
                fill
                className="object-cover"
                sizes="(max-width: 1400px) 100vw, 1400px"
                quality={55}
              />
              <div className={`absolute inset-0 bg-gradient-to-r ${ad.color} flex items-center px-3 sm:px-6 md:px-12 gap-2 sm:gap-4 md:gap-8`}>
                <div className="shrink-0 min-w-0">
                  <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-rose-200 font-semibold">{ad.tag}</span>
                  <p className="text-white font-headline font-bold text-sm sm:text-xl md:text-3xl leading-tight truncate">{ad.headline}</p>
                </div>
                <div className="border-l border-white/30 pl-4 sm:pl-6 md:pl-8 hidden sm:block min-w-0">
                  <p className="text-white/90 text-xs sm:text-sm md:text-base leading-snug line-clamp-2">{ad.sub}</p>
                </div>
                <div className="ml-auto shrink-0">
                  <a
                    href="https://www.instagram.com/pehnavabyneha/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block border border-white/60 text-white text-[10px] sm:text-xs font-semibold px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full hover:bg-white hover:text-rose-900 transition-colors whitespace-nowrap"
                  >
                    Explore →
                  </a>
                </div>
              </div>
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
