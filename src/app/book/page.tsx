import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BookingWizard } from '@/components/booking/booking-wizard';
import { Skeleton } from '@/components/ui/skeleton';
import { getPublicCategories, getPublicContact } from '@/lib/public-site';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Book Your Stay',
  description: 'Send a booking request to Hotel Shanti Palace in three quick steps. No online payment needed; pay at the hotel.',
  alternates: { canonical: '/book' },
  openGraph: { title: 'Book Your Stay | Hotel Shanti Palace', url: '/book' },
};

export default async function BookPage() {
  const [categories, contact] = await Promise.all([getPublicCategories(), getPublicContact()]);

  return (
    <div className="container py-12 md:py-20">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-4xl font-bold text-center mb-4">Make a Reservation</h1>
        <p className="text-lg text-muted-foreground text-center mb-12">
          We&apos;re excited to welcome you. Please fill out the details below.
        </p>
        {categories.length === 0 ? (
          <p className="text-center text-muted-foreground">
            Online booking is unavailable right now. Please use the contact page to reach us.
          </p>
        ) : (
          <Suspense
            fallback={
              <div className="space-y-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-96 w-full" />
              </div>
            }
          >
            <BookingWizard
              allRooms={categories}
              pricing={{ taxRate: contact.taxRate, serviceChargeRate: contact.serviceChargeRate }}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
