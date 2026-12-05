'use client';

import { usePathname } from 'next/navigation';
import { Header } from './header';
import { Footer } from './footer';
import type { RoomCategory } from '@/lib/types';
import type { HotelContact } from '@/lib/public-site';

export function PublicShell({
  children,
  categories,
  contact,
}: {
  children: React.ReactNode;
  categories: RoomCategory[];
  contact: HotelContact;
}) {
  const pathname = usePathname();
  const hideChrome = pathname.startsWith('/admin') || pathname.startsWith('/bill');

  return (
    <>
      {!hideChrome && <Header categories={categories} />}
      <main className="flex-grow">{children}</main>
      {!hideChrome && <Footer contact={contact} />}
    </>
  );
}
