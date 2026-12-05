import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/layout/legal-page';
import { getPublicContact } from '@/lib/public-site';
import { formatClockTime } from '@/lib/format';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms for booking and staying at Hotel Shanti Palace: reservations, payment at the hotel, check-in and check-out, and guest conduct.',
  alternates: { canonical: '/terms' },
};

export default async function TermsPage() {
  const c = await getPublicContact();
  const checkIn = formatClockTime(c.checkInTime);
  const checkOut = formatClockTime(c.checkOutTime);
  const reach = [c.phone && `call ${c.phone}`, c.email && `email ${c.email}`].filter(Boolean).join(' or ');
  const extras = [c.taxRate > 0 && `GST at ${c.taxRate}%`, c.serviceChargeRate > 0 && `a service charge of ${c.serviceChargeRate}%`].filter(Boolean).join(' and ');

  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms apply when you use this website to request a booking with {c.name} or stay with us. By sending a booking
        request you confirm that you have read them.
      </p>

      <LegalSection title="1. Booking requests">
        <p>
          Submitting the booking form sends us a <strong className="text-foreground">request</strong>; it is not a confirmed
          reservation until our team confirms it with you. Rooms are subject to availability, and we may decline or cancel a
          request that we cannot honour (for example, if the information given is incorrect).
        </p>
      </LegalSection>

      <LegalSection title="2. Prices and payment">
        <p>
          No online payment is taken on this website. You pay at the hotel, at check-in or check-out, by the payment methods the
          hotel accepts. Prices are shown in Indian rupees per room per night; the total shown while booking is an estimate.{' '}
          {extras ? `The final bill adds ${extras}, and any extra services you use during your stay.` : 'Any taxes, service charges and extra services used during your stay are added to the final bill.'}
        </p>
      </LegalSection>

      <LegalSection title="3. Check-in and check-out">
        <p>
          {checkIn || checkOut ? (
            <>
              {checkIn && <>Check-in is from {checkIn}. </>}
              {checkOut && <>Check-out is by {checkOut}. </>}
            </>
          ) : (
            <>Our check-in and check-out times are confirmed with your booking. </>
          )}
          Early check-in and late check-out depend on availability and may be charged. A valid government-issued photo ID is
          required for every adult guest at check-in.
        </p>
      </LegalSection>

      <LegalSection title="4. Changes and cancellations">
        <p>
          If your plans change, please let us know as early as you can{reach ? <> &mdash; {reach}</> : <>, using the <Link href="/contact" className="text-primary hover:underline">contact page</Link></>}.
          Because nothing is paid online, there is nothing to refund through the website; any charge that applies to a late
          cancellation or no-show will be explained to you when your booking is confirmed.
        </p>
      </LegalSection>

      <LegalSection title="5. Guests and room capacity">
        <p>
          Each room type has a maximum number of guests, shown on the room page. Bookings must fit within it. Extra guests are
          allowed only with the hotel&apos;s agreement.
        </p>
      </LegalSection>

      <LegalSection title="6. Guest conduct">
        <p>
          Please respect other guests, staff and the property. The hotel may ask guests to leave, without refund of amounts
          already used, in case of unlawful or disruptive behaviour, or damage to property.
        </p>
      </LegalSection>

      <LegalSection title="7. Liability">
        <p>
          To the extent the law allows, the hotel is not responsible for loss of or damage to personal belongings that are not
          handed over for safekeeping. Nothing in these terms limits any right you have under applicable law.
        </p>
      </LegalSection>

      <LegalSection title="8. Governing law">
        <p>These terms are governed by the laws of India. Disputes are subject to the courts that have jurisdiction over the hotel&apos;s location.</p>
        <p>
          How we handle your information is described in our <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
