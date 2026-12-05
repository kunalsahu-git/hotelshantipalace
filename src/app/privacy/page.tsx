import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/layout/legal-page';
import { getPublicContact } from '@/lib/public-site';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What personal information Hotel Shanti Palace collects through this website, why, and how to reach us about it.',
  alternates: { canonical: '/privacy' },
};

export default async function PrivacyPage() {
  const c = await getPublicContact();
  const reach = [c.email && `email ${c.email}`, c.phone && `call ${c.phone}`].filter(Boolean).join(' or ');

  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what personal information {c.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) collects through this
        website, what we use it for, and the choices you have.
      </p>

      <LegalSection title="1. Information we collect">
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong className="text-foreground">Booking requests:</strong> your name, phone number, email address, number of
            guests and rooms, dates, chosen room type and any special requests you type in.
          </li>
          <li>
            <strong className="text-foreground">Enquiries:</strong> your name, email address, optional phone number and the
            message you send us.
          </li>
          <li>
            <strong className="text-foreground">Check-in:</strong> before or at check-in we may ask for a valid government photo
            ID and related details (for example through a secure upload link we send you), as hotels are required to record
            guest identity.
          </li>
          <li>
            <strong className="text-foreground">Technical data:</strong> like most websites, our hosting provider and servers
            process your IP address and basic request information to deliver the site, prevent abuse and limit spam.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. How we use it">
        <p>
          We use your information to handle your booking request and contact you about it, to answer your enquiry, to check you
          in and prepare your bill, to keep the records the hotel must keep by law, and to keep the website secure. We do not
          sell your personal information.
        </p>
      </LegalSection>

      <LegalSection title="3. Who can see it">
        <p>
          Hotel staff who handle reservations and front-desk work can see it. We use service providers to run the website and
          store data (for example website hosting, a database host and an image/document storage service), and they process it
          on our behalf. We may also share information with authorities where the law requires it.
        </p>
      </LegalSection>

      <LegalSection title="4. Cookies and third-party content">
        <p>
          The public pages of this site do not require you to log in and we do not run advertising cookies. Staff sign-in pages
          use cookies to keep staff signed in. Some pages load content from other services &mdash; for example a Google Maps
          view on the contact page, the promotional video (YouTube) and photos from image hosts &mdash; and those services may
          receive your IP address and set their own cookies under their own policies.
        </p>
      </LegalSection>

      <LegalSection title="5. How long we keep it">
        <p>
          We keep booking and guest records for as long as we need them to run the hotel, handle questions or disputes about a
          stay, and meet legal and accounting obligations. Enquiries that do not lead to a booking are kept for a limited time
          so we can follow up on them.
        </p>
      </LegalSection>

      <LegalSection title="6. Your choices">
        <p>
          You can ask us to show you the personal information we hold about you, correct it, or delete it where we are not
          required to keep it{reach ? <> &mdash; {reach}</> : <> &mdash; use the <Link href="/contact" className="text-primary hover:underline">contact page</Link></>}.
          {' '}We will respond as soon as we reasonably can.
        </p>
      </LegalSection>

      <LegalSection title="7. Contact">
        <p>
          {c.name}
          {c.address ? `, ${c.address}` : ''}.
          {reach ? ` You can ${reach}.` : ' '}
          {!reach && (
            <>
              Reach us through the <Link href="/contact" className="text-primary hover:underline">contact page</Link>.
            </>
          )}
        </p>
        <p>
          We may update this policy from time to time; the date at the top shows when it last changed. See also our{' '}
          <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
