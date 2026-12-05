'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Honeypot } from '@/components/honeypot';
import type { BookingFormData } from '@/lib/schemas';
import type { RoomCategory } from '@/lib/types';
import { errorMessage, postJson } from '@/lib/api-client';
import { estimateStay, formatINR, nightsBetween, toDay, type Pricing } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, PartyPopper } from 'lucide-react';

/** `data` is the already-validated form (trimmed and coerced by the schema) handed over by the wizard. */
export function Step3Review({
  prevStep,
  allRooms,
  data,
  pricing,
}: {
  prevStep: () => void;
  allRooms: RoomCategory[];
  data: BookingFormData | null;
  pricing: Pricing;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const honeypot = useRef<HTMLInputElement>(null);

  const room = data ? allRooms.find((r) => r.id === data.categoryId) : undefined;

  if (!data || !room) {
    // Only reachable if the wizard state was lost; send the guest back instead of submitting bad data.
    return (
      <div className="text-center">
        <p className="text-destructive mb-4">Something went wrong. Please go back and check your details.</p>
        <Button type="button" variant="outline" size="lg" onClick={prevStep}>
          <ArrowLeft className="mr-2 h-5 w-5" /> Go Back
        </Button>
      </div>
    );
  }

  const numberOfNights = nightsBetween(data.checkIn, data.checkOut);
  const numberOfRooms = data.numberOfRooms || 1;
  const estimate = estimateStay(room.basePrice, numberOfNights, numberOfRooms, pricing);

  const handleConfirmBooking = async () => {
    setIsSubmitting(true);
    try {
      // The server re-checks everything and works out the price itself.
      const { id } = await postJson<{ id: string }>('/api/bookings', {
        guestName: data.guestName,
        guestEmail: data.guestEmail,
        guestPhone: data.guestPhone,
        numberOfGuests: data.numberOfGuests,
        numberOfRooms,
        specialRequests: data.specialRequests || '',
        categoryId: room.id,
        checkIn: toDay(data.checkIn),
        checkOut: toDay(data.checkOut),
        website: honeypot.current?.value ?? '',
      });
      router.push(`/booking-confirmed?id=${encodeURIComponent(id)}`);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not complete your booking',
        description: errorMessage(err),
      });
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <Honeypot ref={honeypot} />
      <div>
        <h2 className="text-2xl font-bold">Review & Confirm</h2>
        <p className="text-muted-foreground">Please review your booking details before confirming.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Booking Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                <div><strong className="block text-muted-foreground">Full Name</strong> {data.guestName}</div>
                <div><strong className="block text-muted-foreground">Phone</strong> {data.guestPhone}</div>
                <div><strong className="block text-muted-foreground">Email</strong> {data.guestEmail}</div>
                <div><strong className="block text-muted-foreground">Guests</strong> {data.numberOfGuests}</div>
                <div><strong className="block text-muted-foreground">Rooms</strong> {numberOfRooms}</div>
            </div>
            <hr />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                 <div><strong className="block text-muted-foreground">Room Type</strong> {room.name}</div>
                 <div><strong className="block text-muted-foreground">Stay</strong> {numberOfNights} night{numberOfNights > 1 ? 's' : ''} · {numberOfRooms} room{numberOfRooms > 1 ? 's' : ''}</div>
                 <div><strong className="block text-muted-foreground">Check-in</strong> {format(data.checkIn, "EEE, dd MMM yyyy")}</div>
                 <div><strong className="block text-muted-foreground">Check-out</strong> {format(data.checkOut, "EEE, dd MMM yyyy")}</div>
            </div>
            {data.specialRequests && (
                <>
                  <hr />
                  <div>
                    <strong className="block text-muted-foreground">Special Requests</strong>
                    <p className="italic text-muted-foreground">&ldquo;{data.specialRequests}&rdquo;</p>
                  </div>
                </>
            )}
             <hr />
             <div className="space-y-1">
               <div className="flex justify-between text-muted-foreground text-sm">
                 <span>{formatINR(room.basePrice)} × {numberOfNights} night{numberOfNights > 1 ? 's' : ''} × {numberOfRooms} room{numberOfRooms > 1 ? 's' : ''}</span>
                 <span>{formatINR(estimate.roomCharges)}</span>
               </div>
               {estimate.serviceChargeAmount > 0 && (
                 <div className="flex justify-between text-muted-foreground text-sm">
                   <span>Service charge ({pricing.serviceChargeRate}%)</span>
                   <span>{formatINR(estimate.serviceChargeAmount)}</span>
                 </div>
               )}
               {estimate.taxAmount > 0 && (
                 <div className="flex justify-between text-muted-foreground text-sm">
                   <span>GST ({pricing.taxRate}%)</span>
                   <span>{formatINR(estimate.taxAmount)}</span>
                 </div>
               )}
               <div className="flex justify-between items-center font-bold text-xl pt-2">
                  <span>Estimated Total</span>
                  <span className="text-primary">{formatINR(estimate.total)}</span>
               </div>
               {!estimate.hasExtras && (
                 <p className="text-xs text-muted-foreground">+ taxes extra, if applicable. The final bill is settled at the hotel.</p>
               )}
             </div>
        </CardContent>
      </Card>

       <Alert className="bg-primary/5 border-primary/20 text-primary-foreground">
          <PartyPopper className="h-4 w-4 text-primary" />
          <AlertTitle className="text-primary font-bold">No Payment Needed Now</AlertTitle>
          <AlertDescription className="text-primary/90">
            Your booking request will be confirmed by our team. You can pay at the hotel during check-in or check-out.
          </AlertDescription>
        </Alert>

      <p className="text-xs text-muted-foreground">
        By confirming, you agree to our{' '}
        <Link href="/terms" target="_blank" className="underline hover:text-primary">Terms of Service</Link> and{' '}
        <Link href="/privacy" target="_blank" className="underline hover:text-primary">Privacy Policy</Link>.
      </p>

      <div className="flex justify-between">
        <Button type="button" variant="outline" size="lg" onClick={prevStep} disabled={isSubmitting}>
          <ArrowLeft className="mr-2 h-5 w-5" /> Back
        </Button>
        <Button type="button" size="lg" onClick={handleConfirmBooking} disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Confirm My Booking'}
        </Button>
      </div>
    </div>
  );
}
