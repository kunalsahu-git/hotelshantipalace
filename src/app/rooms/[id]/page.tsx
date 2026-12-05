import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { Wifi, Tv, Wind, Users, ArrowLeft } from 'lucide-react';
import { getPublicCategories, getPublicContact } from '@/lib/public-site';
import { formatINR } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RoomBookingWidget } from './_components/room-booking-widget';
import Link from 'next/link';
import { RoomGallery } from './_components/room-gallery';

const amenityIcons: { [key: string]: React.ElementType } = {
  'Free WiFi': Wifi,
  'Flat-screen TV': Tv,
  'Air Conditioning': Wind,
};

// Room types are managed in the admin panel, so pages are rendered on demand and refreshed every minute
// (a category added today works immediately; an unknown or deactivated id is a 404).
export const revalidate = 60;

type Props = { params: Promise<{ id: string }> };

async function findRoom(id: string) {
  const categories = await getPublicCategories();
  return categories.find((r) => r.id === id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const room = await findRoom(id);
  if (!room) return { title: 'Room not found', robots: { index: false } };

  const title = room.name;
  const description = `${room.description} Up to ${room.maxOccupancy} guests per room, from ${formatINR(room.basePrice)} per night.`;
  const image = room.photoUrl?.trim();
  return {
    title,
    description,
    alternates: { canonical: `/rooms/${room.id}` },
    openGraph: {
      title: `${title} | Hotel Shanti Palace`,
      description,
      url: `/rooms/${room.id}`,
      ...(image && { images: [{ url: image, alt: room.name }] }),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description },
  };
}

export default async function RoomDetailPage({ params }: Props) {
  const { id } = await params;
  const [room, contact] = await Promise.all([findRoom(id), getPublicContact()]);

  if (!room) {
    notFound();
  }

  return (
    <div className="container py-12 md:py-20">
      <div className="mb-6">
        <Button variant="ghost" asChild>
          <Link href="/rooms">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to All Rooms
          </Link>
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-8 lg:gap-12">
        <div className="lg:col-span-2">
            <div className="mb-6">
                 <h1 className="text-4xl md:text-5xl font-bold ">{room.name}</h1>
            </div>
            
            <RoomGallery room={room} />
            
            <div className="max-w-none text-lg text-muted-foreground mb-8">
                <p>{room.description}</p>
            </div>
            
            <div className="space-y-8">
                <div>
                    <h3 className="text-2xl font-semibold mb-4">Key Features</h3>
                     <div className="flex items-center gap-3 text-lg text-muted-foreground">
                        <Users className="w-5 h-5 text-primary" />
                        <span>Sleeps up to {room.maxOccupancy} guests per room</span>
                    </div>
                </div>
                <div>
                    <h3 className="text-2xl font-semibold mb-4">Amenities</h3>
                    <div className="flex flex-wrap gap-2">
                        {room.amenities.map((amenity, index) => {
                             const Icon = amenityIcons[amenity];
                             return (
                                <Badge key={index} variant="secondary" className="flex items-center gap-2 py-1.5 px-3 text-sm">
                                     {Icon && <Icon className="w-4 h-4" />}
                                     <span>{amenity}</span>
                                </Badge>
                             )
                        })}
                    </div>
                </div>
            </div>
        </div>

        <div className="lg:col-span-1">
            <div className="sticky top-28">
                 <Suspense fallback={<div className="h-96 rounded-lg border bg-card" aria-hidden="true" />}>
                   <RoomBookingWidget room={room} pricing={{ taxRate: contact.taxRate, serviceChargeRate: contact.serviceChargeRate }} />
                 </Suspense>
            </div>
        </div>
      </div>
    </div>
  );
}
