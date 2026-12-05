import type { Metadata, Viewport } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';
import { Toaster } from '@/components/ui/toaster';
import { PublicShell } from '@/components/layout/public-shell';
import { getPublicCategories, getPublicContact, siteUrl } from '@/lib/public-site';

// Room prices, contact details and the nav are read from the database; refresh them every minute.
export const revalidate = 60;

const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-fraunces',
});

export const viewport: Viewport = {
  themeColor: '#FDFAF6',
};

const DEFAULT_DESCRIPTION =
  'Book a comfortable, peaceful stay at Hotel Shanti Palace. Pick your room, send a booking request online and pay at the hotel.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: 'Hotel Shanti Palace | Discover The Peace',
    template: '%s | Hotel Shanti Palace',
  },
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'Hotel Shanti Palace',
    locale: 'en_IN',
    title: 'Hotel Shanti Palace | Discover The Peace',
    description: DEFAULT_DESCRIPTION,
    images: [{ url: '/favicon/android-chrome-512x512.png', width: 512, height: 512, alt: 'Hotel Shanti Palace' }],
  },
  twitter: {
    card: 'summary',
    title: 'Hotel Shanti Palace | Discover The Peace',
    description: DEFAULT_DESCRIPTION,
  },
  icons: {
    icon: [
      { url: '/favicon/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/favicon/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/favicon/apple-touch-icon.png',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [categories, contact] = await Promise.all([getPublicCategories(), getPublicContact()]);

  return (
    <html lang="en-IN" className={`${dmSans.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <body
        className={cn(
          'min-h-dvh bg-background font-body antialiased flex flex-col'
        )}
      >
        <PublicShell categories={categories} contact={contact}>
          {children}
        </PublicShell>
        <Toaster />
      </body>
    </html>
  );
}
