import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { BedDouble, Briefcase, Cake, Gem, Heart, Phone, Users, Wine } from 'lucide-react';
import { getPublicContact, getPublicHalls } from '@/lib/public-site';
import { telHref } from '@/lib/format';
import { SafeImage } from '@/components/safe-image';
import { Button } from '@/components/ui/button';
import { EventEnquiryForm } from '@/components/enquiry/event-enquiry-form';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Weddings and Events',
  description: 'Host your wedding, reception or celebration at Hotel Shanti Palace. Two halls, rooms for your guests, and a team to plan it with you.',
  alternates: { canonical: '/events' },
  openGraph: { title: 'Weddings and Events | Hotel Shanti Palace', url: '/events' },
};

const occasions = [
  { icon: Heart, title: 'Weddings', text: 'Ceremonies and functions with room for the whole family.', type: 'Wedding' },
  { icon: Wine, title: 'Receptions', text: 'An elegant evening for friends, family and colleagues.', type: 'Reception' },
  { icon: Gem, title: 'Engagements', text: 'A warm, intimate setting for the first big step.', type: 'Engagement' },
  { icon: Cake, title: 'Birthdays and anniversaries', text: 'Milestones celebrated with the people who matter.', type: 'Birthday or anniversary' },
  { icon: Briefcase, title: 'Corporate events', text: 'Conferences, dinners and get-togethers.', type: 'Corporate event' },
];

export default async function EventsPage() {
  const [halls, contact] = await Promise.all([getPublicHalls(), getPublicContact()]);

  return (
    <div>
      <section className="bg-card py-16 md:py-24">
        <div className="container text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Weddings and events</p>
          <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold md:text-6xl">Celebrate your big day in peace and comfort</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Weddings, receptions and celebrations in our halls, with rooms for your guests and one team to plan it all with you.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg"><a href="#enquire">Check your date</a></Button>
            {contact.phone && (
              <Button asChild size="lg" variant="outline">
                <a href={telHref(contact.phone)}><Phone className="mr-2 h-4 w-4" aria-hidden="true" />Call {contact.phone}</a>
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="container py-16">
        <h2 className="text-center text-3xl font-bold">What we host</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {occasions.map(({ icon: Icon, title, text, type }) => (
            <Link key={title} href={`/events?type=${encodeURIComponent(type)}#enquire`} className="group rounded-xl border bg-background p-6 text-center transition-colors hover:border-primary">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <Icon className="h-7 w-7 text-primary" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </Link>
          ))}
        </div>
      </section>

      {halls.length > 0 && (
        <section className="bg-card py-16">
          <div className="container">
            <h2 className="text-center text-3xl font-bold">Our {halls.length === 2 ? 'two ' : ''}halls</h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Pick the space that fits your guest list. Not sure? Tell us about your event and we&apos;ll advise.</p>
            <div className="mt-10 grid gap-8 md:grid-cols-2">
              {halls.map((h) => (
                <article key={h.id ?? h.name} className="overflow-hidden rounded-2xl border bg-background">
                  <div className="relative h-60 w-full">
                    <SafeImage src={h.photoUrl} alt={h.name} fill className="object-cover" sizes="(min-width: 768px) 50vw, 100vw" />
                  </div>
                  <div className="space-y-4 p-6">
                    <h3 className="text-2xl font-bold">{h.name}</h3>
                    {h.description && <p className="text-muted-foreground">{h.description}</p>}
                    <div className="flex flex-wrap gap-4 text-sm">
                      {h.capacity > 0 && <span className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" aria-hidden="true" />Up to {h.capacity} seated</span>}
                      {h.floatingCapacity > 0 && <span className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" aria-hidden="true" />Up to {h.floatingCapacity} standing</span>}
                    </div>
                    {h.features.length > 0 && (
                      <ul className="flex flex-wrap gap-2">
                        {h.features.map((f) => <li key={f} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">{f}</li>)}
                      </ul>
                    )}
                    <Button asChild variant="outline"><Link href={`/events?hall=${encodeURIComponent(h.id ?? "")}#enquire`}>Enquire about this hall</Link></Button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="container py-16">
        <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-3">
          <div className="text-center"><Users className="mx-auto h-8 w-8 text-primary" aria-hidden="true" /><h3 className="mt-3 font-bold">One team</h3><p className="mt-1 text-sm text-muted-foreground">A single point of contact from first call to the last guest leaving.</p></div>
          <div className="text-center"><BedDouble className="mx-auto h-8 w-8 text-primary" aria-hidden="true" /><h3 className="mt-3 font-bold">Rooms for your guests</h3><p className="mt-1 text-sm text-muted-foreground">Family staying over? Ask about rooms for the whole group.</p></div>
          <div className="text-center"><Heart className="mx-auto h-8 w-8 text-primary" aria-hidden="true" /><h3 className="mt-3 font-bold">Made around you</h3><p className="mt-1 text-sm text-muted-foreground">Tell us what you need and we&apos;ll tell you what we can arrange.</p></div>
        </div>
      </section>

      <section id="enquire" className="scroll-mt-24 bg-card py-16">
        <div className="container max-w-3xl">
          <h2 className="text-center text-3xl font-bold">Tell us about your event</h2>
          <p className="mt-3 text-center text-muted-foreground">Share a few details and we&apos;ll check the hall on your date and call you back.</p>
          <div className="mt-8 rounded-2xl border bg-background p-6 md:p-8">
            <Suspense fallback={<div className="h-96" />}>
              <EventEnquiryForm halls={halls.map((h) => ({ id: h.id as string, name: h.name }))} />
            </Suspense>
          </div>
        </div>
      </section>
    </div>
  );
}
