import type { Metadata } from 'next';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { bills } from '@/db/schema';
import { getHotelSettings } from '@/server/hotel';
import { BillPageClient } from './bill-page-client';

async function fetchBillMeta(id: string) {
  try {
    const [row] = await db
      .select({
        guestName: bills.guestName,
        totalAmount: bills.totalAmount,
        numberOfNights: bills.numberOfNights,
        paymentStatus: bills.paymentStatus,
      })
      .from(bills)
      .where(eq(bills.id, id))
      .limit(1);
    if (!row) return null;
    const hotel = await getHotelSettings();
    return { ...row, hotelName: hotel?.hotelName || 'Hotel Shanti Palace' };
  } catch {
    // Metadata is cosmetic: never break the page (or leak an error) because the database hiccuped.
    return null;
  }
}

function formatRupees(amount: number) {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const meta = await fetchBillMeta(id);

  if (!meta) {
    return {
      title: 'Invoice | Hotel Shanti Palace',
      description: 'View your invoice from Hotel Shanti Palace.',
    };
  }

  const { guestName, totalAmount, numberOfNights, hotelName, paymentStatus } = meta;
  const paid = paymentStatus === 'paid' ? ' · Paid ✓' : '';

  const title = `Invoice for ${guestName} — ${hotelName}`;
  const description =
    `${numberOfNights} night${numberOfNights !== 1 ? 's' : ''} · Total: ${formatRupees(totalAmount)}${paid}. ` +
    `View your complete invoice including room charges, taxes, and payment details.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      siteName: hotelName,
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default async function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BillPageClient id={id} />;
}
