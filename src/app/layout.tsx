import type { Metadata, Viewport } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';
import { Toaster } from '@/components/ui/toaster';
import { PublicShell } from '@/components/layout/public-shell';
import { SpeedInsights } from "@vercel/speed-insights/next"
import { Analytics } from "@vercel/analytics/next"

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

export const metadata: Metadata = {
  title: 'Hotel Shanti Palace | Discover The Peace',
  description: 'Book your stay at Hotel Shanti Palace for a peaceful and luxurious experience in the heart of the city.',
  icons: {
    icon: [
      
      { url: '/favicon/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/favicon/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/favicon/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <body
        className={cn(
          'min-h-dvh bg-background font-body antialiased flex flex-col'
        )}
      >
        <PublicShell>{children}</PublicShell>
        <Toaster />
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
