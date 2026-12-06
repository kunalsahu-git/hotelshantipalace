import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Phone } from 'lucide-react';
import { getPublicCategories, getPublicContact } from '@/lib/public-site';
import { MAX_ROOMS_PER_BOOKING, telHref } from '@/lib/format';
import { GroupBookingForm } from '@/components/enquiry/group-booking-form';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Group Bookings',
  description: `Need more than ${MAX_ROOMS_PER_BOOKING} rooms? Tell us your dates and group size and we'll arrange the rooms and a group rate.`,
  alternates: { canonical: '/group-booking' },
  openGraph: { title: 'Group Bookings | Hotel Shanti Palace', url: '/group-booking' },
};

export default async function GroupBookingPage() {
  const [categories, contact] = await Promise.all([getPublicCategories(), getPublicContact()]);

  return (
    <div className="container max-w-3xl py-12 md:py-20">
      <div className="text-center">
        <h1 className="text-4xl font-bold md:text-5xl">Group bookings</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Booking more than {MAX_ROOMS_PER_BOOKING} rooms for a family, wedding party or team? Tell us your dates and we&apos;ll arrange the rooms together and quote a group rate.
        </p>
        {contact.phone && (
          <p className="mt-4 flex items-center justify-center gap-2 text-muted-foreground">
            <Phone className="h-4 w-4" aria-hidden="true" />
            Prefer to talk? <a className="font-semibold text-primary hover:underline" href={telHref(contact.phone)}>{contact.phone}</a>
          </p>
        )}
      </div>
      <div className="mt-10 rounded-2xl border bg-card p-6 md:p-8">
        <Suspense fallback={<div className="h-96" />}>
          <GroupBookingForm categories={categories.map((c) => ({ id: c.id as string, name: c.name }))} />
        </Suspense>
      </div>
    </div>
  );
}
