import type { Metadata } from 'next';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { EnquiryForm } from '@/components/contact/enquiry-form';
import { getPublicContact } from '@/lib/public-site';
import { formatClockTime, mapEmbedUrl, telHref } from '@/lib/format';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with Hotel Shanti Palace for questions, enquiries or help with your booking.',
  alternates: { canonical: '/contact' },
  openGraph: { title: 'Contact Us | Hotel Shanti Palace', url: '/contact' },
};

export default async function ContactPage() {
  const c = await getPublicContact();
  const checkIn = formatClockTime(c.checkInTime);
  const checkOut = formatClockTime(c.checkOutTime);
  const hasDetails = !!(c.address || c.phone || c.email || checkIn || checkOut);

  return (
    <div className="container py-12 md:py-20">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold">Contact Us</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          We&apos;d love to hear from you. Get in touch with us for any questions or enquiries.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
        {/* Contact Details */}
        <div className="space-y-8">
          <div>
            <h2 className="text-3xl font-bold mb-6">Get in Touch</h2>
            {hasDetails ? (
              <div className="space-y-6 text-lg">
                {c.address && (
                  <div className="flex items-start gap-4">
                    <div className="bg-primary/10 p-3 rounded-full mt-1">
                      <MapPin className="w-6 h-6 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-semibold">Address</h3>
                      <p className="text-muted-foreground whitespace-pre-line">{c.address}</p>
                    </div>
                  </div>
                )}
                {c.phone && (
                  <div className="flex items-start gap-4">
                    <div className="bg-primary/10 p-3 rounded-full mt-1">
                      <Phone className="w-6 h-6 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-semibold">Phone</h3>
                      <a href={telHref(c.phone)} className="text-muted-foreground hover:text-primary transition-colors">
                        {c.phone}
                      </a>
                    </div>
                  </div>
                )}
                {c.email && (
                  <div className="flex items-start gap-4">
                    <div className="bg-primary/10 p-3 rounded-full mt-1">
                      <Mail className="w-6 h-6 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-semibold">Email</h3>
                      <a href={`mailto:${c.email}`} className="text-muted-foreground hover:text-primary transition-colors break-all">
                        {c.email}
                      </a>
                    </div>
                  </div>
                )}
                {(checkIn || checkOut) && (
                  <div className="flex items-start gap-4">
                    <div className="bg-primary/10 p-3 rounded-full mt-1">
                      <Clock className="w-6 h-6 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-semibold">Hotel Timings</h3>
                      {checkIn && <p className="text-muted-foreground">Check-in: From {checkIn}</p>}
                      {checkOut && <p className="text-muted-foreground">Check-out: Until {checkOut}</p>}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-lg text-muted-foreground">Send us a message using the form and we&apos;ll get back to you.</p>
            )}
          </div>
          {c.address && (
            <div className="aspect-video w-full rounded-lg overflow-hidden shadow-lg">
              <iframe
                src={mapEmbedUrl(c.address)}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title={`Map showing ${c.name}`}
              ></iframe>
            </div>
          )}
        </div>

        {/* Enquiry Form */}
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 md:p-8">
          <EnquiryForm />
        </div>
      </div>
    </div>
  );
}
