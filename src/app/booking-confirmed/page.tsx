import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BookingConfirmation } from './booking-confirmation';
import { getPublicContact } from '@/lib/public-site';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Booking Request Sent',
  robots: { index: false, follow: false },
};

export default async function BookingConfirmedPage() {
  const contact = await getPublicContact();
  return (
    <Suspense fallback={<div className="container py-20 text-center text-muted-foreground">Loading confirmation...</div>}>
      <BookingConfirmation contact={{ phone: contact.phone, email: contact.email }} />
    </Suspense>
  );
}
