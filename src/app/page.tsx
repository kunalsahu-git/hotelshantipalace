import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { BedDouble, MapPin, ConciergeBell, Flower2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BookingBar } from '@/components/booking-bar';
import { getPublicCategories, getPublicContact, siteUrl } from '@/lib/public-site';
import { formatClockTime, formatINR } from '@/lib/format';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { AnimateIn } from '@/components/animate-in';
import { HeroVideoDialog } from '@/components/home/hero-video-dialog';
import { HeroRoomCarousel } from '@/components/home/hero-room-carousel';
import { AdBannerCarousel } from '@/components/home/ad-banner-carousel';
import { RoomsCarousel } from '@/components/home/rooms-carousel';
import { TestimonialsCarousel } from '@/components/home/testimonials-carousel';
import { GallerySection } from '@/components/home/gallery-section';
import { FaqAccordion } from '@/components/home/faq-accordion';

const heroImage = PlaceHolderImages.find((img) => img.id === 'home-hero');
const testimonialImages = {
  t1: PlaceHolderImages.find((img) => img.id === 'testimonial-1'),
  t2: PlaceHolderImages.find((img) => img.id === 'testimonial-2'),
  t3: PlaceHolderImages.find((img) => img.id === 'testimonial-3'),
};

const features = [
  {
    icon: Flower2,
    title: 'Peaceful Atmosphere',
    description: 'Escape the city bustle in our serene and tranquil environment.',
  },
  {
    icon: BedDouble,
    title: 'Comfortable Rooms',
    description: 'Rest and recharge in our well-appointed, cozy rooms.',
  },
  {
    icon: ConciergeBell,
    title: 'Quality Service',
    description: 'Our dedicated staff is here to cater to your every need.',
  },
  {
    icon: MapPin,
    title: 'Prime Location',
    description: 'Conveniently located to explore the best attractions of the city.',
  },
];

const testimonials = [
  {
    name: 'Anjali P.',
    rating: 5,
    review: 'An absolutely wonderful experience. The atmosphere is so peaceful, it feels like a true retreat. The staff were incredibly attentive and made our stay special.',
    avatar: testimonialImages.t1?.imageUrl,
    avatarHint: testimonialImages.t1?.imageHint,
  },
  {
    name: 'Rohan & Priya S.',
    rating: 5,
    review: '"Shanti Palace" is the perfect name. We felt so relaxed from the moment we arrived. The deluxe room was spacious and immaculate. Highly recommended for couples!',
    avatar: testimonialImages.t2?.imageUrl,
    avatarHint: testimonialImages.t2?.imageHint,
  },
  {
    name: 'The Sharma Family',
    rating: 4,
    review: 'A great place for a family stay. The location is excellent, and the rooms are very comfortable. The restaurant served delicious food. We will be back!',
    avatar: testimonialImages.t3?.imageUrl,
    avatarHint: testimonialImages.t3?.imageHint,
  },
];

const baseFaqs = [
  {
    question: "What makes your hotel unique?",
    answer: "Hotel Shanti Palace is crafted with a focus on tranquility and personalized service. Our serene design, elite craftsmanship, and location in a peaceful area ensure a luxurious and restful experience away from the city's hustle.",
  },
  {
    question: "Do you offer customization options for stays?",
    answer: "Yes, we are happy to help you customize your stay for special occasions like anniversaries or birthdays. We can arrange for decorations, cakes, or other special requests. Please contact us to learn more.",
  },
  {
    question: "What amenities are included with the rooms?",
    answer: "Amenities depend on the room type and are listed on each room's page. They typically include free WiFi, a flat-screen TV and, in most room types, air conditioning. If you need something specific, please contact us before booking.",
  },
  {
    question: "How can I book a stay or schedule a visit?",
    answer: "You can book your stay directly through our website using the 'Book Your Stay' button. If you would like to visit the hotel before booking, please contact us via the form on our contact page to schedule a tour with our staff.",
  },
];

export const revalidate = 60;

const HOME_TITLE = 'Hotel Shanti Palace | Discover The Peace';
const HOME_DESCRIPTION =
  'A peaceful place to stay. Choose your room at Hotel Shanti Palace, send a booking request online and pay at the hotel.';

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { title: HOME_TITLE, description: HOME_DESCRIPTION, url: '/' },
};

export default async function Home() {
  const [roomCategories, contact] = await Promise.all([getPublicCategories(), getPublicContact()]);
  const checkInLabel = formatClockTime(contact.checkInTime);
  const checkOutLabel = formatClockTime(contact.checkOutTime);

  const faqs = [
    ...baseFaqs,
    {
      question: 'Do I need to pay online?',
      answer:
        'No. Booking on this website sends us a request, and you pay at the hotel during check-in or check-out. Our team confirms your request with you first.',
    },
    ...(checkInLabel || checkOutLabel
      ? [
          {
            question: 'What are the check-in and check-out times?',
            answer: `${checkInLabel ? `Check-in is from ${checkInLabel}. ` : ''}${checkOutLabel ? `Check-out is by ${checkOutLabel}. ` : ''}A valid government-issued photo ID is required at check-in.`,
          },
        ]
      : []),
  ];

  const prices = roomCategories.map((c) => c.basePrice).filter((n) => Number.isFinite(n));
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: contact.name,
    url: siteUrl(),
    ...(contact.phone && { telephone: contact.phone }),
    ...(contact.email && { email: contact.email }),
    ...(contact.address && { address: { '@type': 'PostalAddress', streetAddress: contact.address, addressCountry: 'IN' } }),
    ...(contact.checkInTime && { checkinTime: contact.checkInTime }),
    ...(contact.checkOutTime && { checkoutTime: contact.checkOutTime }),
    ...(prices.length > 0 && {
      priceRange: Math.min(...prices) === Math.max(...prices)
        ? formatINR(prices[0])
        : `${formatINR(Math.min(...prices))} - ${formatINR(Math.max(...prices))}`,
    }),
  };

  const galleryImages = Array.from({ length: 18 }, (_, i) =>
    PlaceHolderImages.find((p) => p.id === `gallery-${i + 1}`)
  );
  const faqImage = PlaceHolderImages.find((img) => img.id === 'faq-image');

  return (
    <div className="flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {/* Hero Section */}
      <section className="relative min-h-[90svh] w-full flex items-center pb-48">
        {heroImage && (
          <Image
            src={heroImage.imageUrl}
            alt="Hotel Shanti Palace"
            fill
            className="object-cover"
            priority
            sizes="100vw"
            data-ai-hint={heroImage.imageHint}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent" />
        
        <div className="relative z-10 container mx-auto px-4">
            <div className="max-w-xl text-left mt-16">
                <h1 className="text-5xl md:text-7xl font-headline font-bold text-white animate-fade-up">
                    A Sanctuary Of Elegance And Comfort.
                </h1>
                <p className="mt-4 text-lg text-gray-200 animate-fade-up delay-150">
                    Nestled in the heart of the city, our hotel offers an exquisite retreat where timeless elegance meets modern sophistication.
                </p>
                <div className="flex items-center gap-6 mt-8 animate-fade-up delay-300">
                    <Button asChild size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-lg py-7 px-10 rounded-full">
                        <Link href="/book">Book Now</Link>
                    </Button>
                    <HeroVideoDialog />
                </div>
                 <div className="flex gap-2 items-center mt-12" aria-hidden="true">
                    <span className="h-1.5 w-1.5 rounded-full bg-white"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-white/50"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-white/50"></span>
                    <span className="h-1.5 w-6 rounded-full bg-white"></span>
                 </div>
            </div>
        </div>

        {roomCategories.length > 0 && (
          <div className="absolute bottom-48 right-12 z-10 w-72 hidden lg:block">
            <HeroRoomCarousel rooms={roomCategories} />
          </div>
        )}
      </section>

      {/* Quick Booking Bar */}
      <div className="-mt-32 relative z-20 container px-4">
        <BookingBar categories={roomCategories} />
      </div>

      {/* Ad Banner Section */}
      <div className="container mx-auto px-4 pt-8">
        <AdBannerCarousel />
      </div>

      {/* Why Choose Us Section */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-foreground">
            Why Choose Shanti Palace?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-3xl mx-auto">
            We are committed to providing an unparalleled experience of peace, comfort, and hospitality.
          </p>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <AnimateIn key={index} delay={index * 100} className="flex flex-col items-center group">
                <div className="bg-primary/10 p-4 rounded-full transition-all duration-300 group-hover:bg-primary/20 group-hover:scale-110">
                  <feature.icon className="w-10 h-10 text-primary" />
                </div>
                <h3 className="mt-4 text-2xl font-semibold">{feature.title}</h3>
                <p className="mt-2 text-muted-foreground">{feature.description}</p>
              </AnimateIn>
            ))}
          </div>
        </div>
      </section>

      {/* Room Highlights Section */}
      <section className="py-20 bg-card">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl md:text-5xl font-bold text-center text-foreground">
            Our Rooms & Suites
          </h2>
          <p className="mt-4 text-lg text-center text-muted-foreground max-w-3xl mx-auto">
            Each room is designed to be a sanctuary of comfort, offering a perfect blend of modern amenities and elegant decor.
          </p>
          <div className="mt-12 relative">
            <RoomsCarousel rooms={roomCategories} />
          </div>
        </div>
      </section>
      
      {/* Weddings and events teaser */}
      <section className="py-20 bg-foreground text-background">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-secondary">Weddings and events</p>
          <h2 className="mt-4 text-4xl md:text-5xl font-bold">Celebrate with us</h2>
          <p className="mt-4 text-lg text-background/80 max-w-2xl mx-auto">
            Weddings, receptions and celebrations in our halls, with rooms for your guests and a team to plan it with you.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" variant="secondary"><Link href="/events">Explore our halls</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-background/40 bg-transparent text-background hover:bg-background/10 hover:text-background"><Link href="/events#enquire">Check your date</Link></Button>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl md:text-5xl font-bold text-center text-foreground mb-12">
            What Our Guests Say
          </h2>
          <div className="relative">
            <TestimonialsCarousel testimonials={testimonials} />
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      <section className="py-20 bg-card">
        <div className="container mx-auto px-4">
          <GallerySection images={galleryImages} />
        </div>
      </section>

      {/* Fashion Partner Section */}
      <section className="py-20 bg-gradient-to-br from-rose-50 via-pink-50 to-fuchsia-50">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-12 items-center">

            {/* Left — branding */}
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <span className="h-px w-8 bg-rose-400" />
                <p className="text-xs uppercase tracking-widest text-rose-500 font-semibold">Exclusive Fashion Partner</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="bg-white rounded-2xl p-3 shadow-md">
                  <Image src="/pehnava-logo.svg" alt="Pehnava By Neha" width={64} height={64} className="object-contain" />
                </div>
                <div>
                  <h2 className="text-4xl md:text-5xl font-headline font-bold text-rose-900">Pehnava</h2>
                  <p className="text-lg text-rose-600 font-medium -mt-1">By Neha</p>
                </div>
              </div>
              <p className="text-muted-foreground text-lg leading-relaxed max-w-md">
                Our exclusive fashion partner, offering a curated range of women&apos;s clothing — from timeless traditional wear to contemporary styles — along with accessories to complete every look.
              </p>

              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Traditional Wear', desc: 'Sarees, Suits & Lehengas' },
                  { label: 'Modern Wear', desc: 'Kurtis, Co-ords & Dresses' },
                  { label: 'Accessories', desc: 'Jewellery & Fashion Extras' },
                  { label: 'Occasion Wear', desc: 'Weddings, Festivals & More' },
                ].map((item) => (
                  <div key={item.label} className="bg-white/70 rounded-xl p-4 border border-rose-100">
                    <p className="font-semibold text-rose-800 text-sm">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <a
                  href="https://www.instagram.com/pehnavabyneha/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
                  </svg>
                  Follow on Instagram
                </a>
                <a
                  href="https://www.instagram.com/pehnavabyneha/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border border-rose-300 text-rose-700 hover:bg-rose-100 font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  View Collection →
                </a>
              </div>
            </div>

            {/* Right — visual */}
            <div className="relative">
              <div className="grid grid-cols-2 gap-4">
                {[
                  {
                    src: '/pehnava/traditional-dress.jpg',
                    alt: 'Traditional Ethnic Wear',
                    tall: true,
                  },
                  {
                    src: '/pehnava/accessories.jpg',
                    alt: 'Women Fashion Accessories',
                    tall: false,
                  },
                  {
                    src: '/pehnava/red-handbag.jpg',
                    alt: 'Designer Handbag',
                    tall: false,
                  },
                  {
                    src: '/pehnava/scarf-blazer.jpg',
                    alt: 'Modern Fashion Collection',
                    tall: false,
                  },
                ].map((item, i) => (
                  <div
                    key={i}
                    className={`relative overflow-hidden rounded-2xl shadow-lg ${i === 0 ? 'row-span-2' : ''}`}
                    style={{ aspectRatio: i === 0 ? '3/4' : '1/1' }}
                  >
                    <Image
                      src={item.src}
                      alt={item.alt}
                      fill
                      className="object-cover hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 768px) 50vw, 25vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-rose-900/30 to-transparent" />
                  </div>
                ))}
              </div>
              {/* Floating tag */}
              <div className="absolute -bottom-4 -left-4 bg-white rounded-2xl shadow-xl px-5 py-3 border border-rose-100">
                <p className="text-xs text-rose-400 font-semibold uppercase tracking-wider">Fashion Partner</p>
                <p className="font-headline font-bold text-rose-800 text-lg leading-tight">Pehnava By Neha</p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-12 items-start">
            <div className="space-y-6 lg:sticky lg:top-28">
              <h2 className="text-4xl md:text-5xl font-bold text-foreground">
                Everything you need to know right now
              </h2>
              {faqImage && (
                <div className="relative rounded-2xl overflow-hidden shadow-lg aspect-[4/3] mt-8">
                  <Image
                    src={faqImage.imageUrl}
                    alt="A guest room at Hotel Shanti Palace"
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    data-ai-hint={faqImage.imageHint}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                </div>
              )}
            </div>

            <div>
              <FaqAccordion faqs={faqs} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
