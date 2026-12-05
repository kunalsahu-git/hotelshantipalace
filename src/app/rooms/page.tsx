import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RoomsPageClient } from './rooms-page-client';
import { getPublicCategories, getPublicContact } from '@/lib/public-site';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Rooms & Suites',
  description: 'Browse the room types at Hotel Shanti Palace, compare prices and capacity, and check availability for your dates.',
  alternates: { canonical: '/rooms' },
  openGraph: { title: 'Rooms & Suites | Hotel Shanti Palace', url: '/rooms' },
};

export default async function RoomsPage() {
  const [categories, contact] = await Promise.all([getPublicCategories(), getPublicContact()]);

  return (
    <div className="container py-12 md:py-20">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold">Our Rooms & Suites</h1>
        <p className="mt-4 text-lg text-muted-foreground">Choose the perfect room for a peaceful stay</p>
      </div>
      <Suspense fallback={<div className="h-96" aria-hidden="true" />}>
        <RoomsPageClient allRooms={categories} pricing={{ taxRate: contact.taxRate, serviceChargeRate: contact.serviceChargeRate }} />
      </Suspense>
    </div>
  );
}
