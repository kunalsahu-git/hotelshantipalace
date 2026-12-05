'use client';

import { useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { shortReference, telHref } from '@/lib/format';
import type { HotelContact } from '@/lib/public-site';

const ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export function BookingConfirmation({ contact }: { contact: Pick<HotelContact, 'phone' | 'email'> }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const bookingId = searchParams.get('id');
  const valid = !!bookingId && ID_PATTERN.test(bookingId);

  // Nothing to confirm without a booking id: go home (in an effect, never during render).
  useEffect(() => {
    if (!valid) router.replace('/');
  }, [valid, router]);

  if (!valid || !bookingId) return null;

  return (
    <div className="container py-20 text-center flex flex-col items-center">
      <Card className="w-full max-w-2xl text-left">
        <CardHeader className="items-center text-center">
          <CheckCircle className="w-16 h-16 text-green-600 mb-4" aria-hidden="true" />
          <CardTitle className="text-4xl">Booking Request Sent!</CardTitle>
          <p className="text-muted-foreground pt-2">
            Our team will review your request and contact you shortly to confirm.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 text-center">
            <p className="font-semibold text-muted-foreground">Booking Reference</p>
            <p className="text-2xl font-mono text-primary font-bold tracking-wider">{shortReference(bookingId)}</p>
            <p className="text-xs text-muted-foreground mt-1">Quote this if you contact us about your booking.</p>
          </div>

          <div className="space-y-4">
             <h3 className="font-semibold text-lg border-b pb-2">Your Details</h3>
             <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant="secondary">Pending Confirmation</Badge>
             </div>
          </div>

          <div className="text-center text-muted-foreground text-sm pt-4">
            <p>No payment is needed online. You can pay at the hotel during check-in or check-out.</p>
            {(contact.phone || contact.email) && (
              <p className="mt-4">
                Have questions? Contact us at{' '}
                {contact.phone && (
                  <a href={telHref(contact.phone)} className="text-primary font-semibold hover:underline">{contact.phone}</a>
                )}
                {contact.phone && contact.email && ' or '}
                {contact.email && (
                  <a href={`mailto:${contact.email}`} className="text-primary font-semibold hover:underline">{contact.email}</a>
                )}
                .
              </p>
            )}
          </div>

          <Button asChild size="lg" className="w-full mt-6">
            <Link href="/">Back to Home</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
