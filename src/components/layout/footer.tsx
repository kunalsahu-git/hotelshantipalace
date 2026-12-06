import Link from 'next/link';
import { Phone, Mail, MapPin } from 'lucide-react';
import { Logo } from '@/components/logo';
import { telHref } from '@/lib/format';
import type { HotelContact } from '@/lib/public-site';

export function Footer({ contact }: { contact: HotelContact }) {
  const hasContact = !!(contact.phone || contact.email || contact.address);

  return (
    <footer className="bg-foreground text-background/80">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Column 1: Logo & Mission */}
          <div className="lg:col-span-2">
            <Link href="/">
              <Logo variant="dark" className="h-auto w-72" />
            </Link>
            <p className="mt-6 text-base max-w-sm">
              Our mission is to provide a sanctuary of peace, comfort, and heartfelt hospitality for every guest.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-lg font-semibold text-background mb-4">Quick Links</h3>
            <ul className="space-y-3">
              <li><Link href="/" className="hover:text-background transition-colors">Home</Link></li>
              <li><Link href="/events" className="hover:text-background transition-colors">Weddings &amp; Events</Link></li>
              <li><Link href="/group-booking" className="hover:text-background transition-colors">Group Bookings</Link></li>
              <li><Link href="/about" className="hover:text-background transition-colors">About Us</Link></li>
              <li><Link href="/rooms" className="hover:text-background transition-colors">Rooms</Link></li>
              <li><Link href="/contact" className="hover:text-background transition-colors">Contact</Link></li>
            </ul>
          </div>

          {/* Column 3: Contact — only what the hotel has actually filled in */}
          <div>
            <h3 className="text-lg font-semibold text-background mb-4">Contact Us</h3>
            {hasContact ? (
              <ul className="space-y-3">
                {contact.phone && (
                  <li className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-secondary" aria-hidden="true" />
                    <a href={telHref(contact.phone)} className="hover:text-background transition-colors">
                      {contact.phone}
                    </a>
                  </li>
                )}
                {contact.email && (
                  <li className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-secondary" aria-hidden="true" />
                    <a href={`mailto:${contact.email}`} className="hover:text-background transition-colors break-all">
                      {contact.email}
                    </a>
                  </li>
                )}
                {contact.address && (
                  <li className="flex items-start gap-3 text-background/80">
                    <MapPin className="w-5 h-5 text-secondary mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{contact.address}</span>
                  </li>
                )}
              </ul>
            ) : (
              <p>
                <Link href="/contact" className="hover:text-background transition-colors">
                  Send us an enquiry
                </Link>
              </p>
            )}
          </div>
        </div>

        <div className="mt-16 border-t border-background/20 pt-8 flex flex-col sm:flex-row justify-between items-center text-sm">
          <p className="mb-4 sm:mb-0 order-2 sm:order-1">&copy; {new Date().getFullYear()} {contact.name}. All rights reserved.</p>
          <div className="flex gap-6 order-1 sm:order-2 mb-4 sm:mb-0">
            <Link href="/privacy" className="hover:text-background transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-background transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
