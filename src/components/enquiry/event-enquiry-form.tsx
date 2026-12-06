'use client';

import { useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Honeypot } from '@/components/honeypot';
import { errorMessage, postJson } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { minBookableDate, toDay } from '@/lib/format';
import { ContactFields, Field } from './enquiry-fields';

export const EVENT_TYPES = ['Wedding', 'Reception', 'Engagement', 'Birthday or anniversary', 'Corporate event', 'Other celebration'];

export function EventEnquiryForm({ halls }: { halls: { id: string; name: string }[] }) {
  const params = useSearchParams();
  const { toast } = useToast();
  const honeypot = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [contact, setContact] = useState({ name: '', phone: '', email: '' });
  const [eventType, setEventType] = useState(EVENT_TYPES.includes(params.get('type') ?? '') ? (params.get('type') as string) : 'Wedding');
  const [eventDate, setEventDate] = useState('');
  const [guests, setGuests] = useState('');
  const [hallId, setHallId] = useState(halls.some((h) => h.id === params.get('hall')) ? (params.get('hall') as string) : 'any');
  const [roomsNeeded, setRoomsNeeded] = useState('0');
  const [note, setNote] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await postJson('/api/enquiries', {
        kind: 'event',
        ...contact,
        eventType,
        eventDate,
        guests: Number(guests),
        hallId: hallId === 'any' ? '' : hallId,
        roomsNeeded: Number(roomsNeeded) || 0,
        note,
        website: honeypot.current?.value ?? '',
      });
      setDone(true);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not send your enquiry', description: errorMessage(err, 'Please try again, or call us directly.') });
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
        <h3 className="mt-4 text-2xl font-bold">Thank you, we have your enquiry</h3>
        <p className="mt-2 text-muted-foreground">Our team will call you soon to talk about your {eventType.toLowerCase()} and check the hall on your date.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Honeypot ref={honeypot} />
      <ContactFields values={contact} onChange={(k, v) => setContact((c) => ({ ...c, [k]: v }))} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Type of event" htmlFor="evt-type">
          <Select value={eventType} onValueChange={setEventType}>
            <SelectTrigger id="evt-type"><SelectValue /></SelectTrigger>
            <SelectContent>{EVENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Event date" htmlFor="evt-date">
          <Input id="evt-date" type="date" required min={toDay(minBookableDate())} value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
        </Field>
        <Field label="Number of guests" htmlFor="evt-guests" hint="An estimate is fine.">
          <Input id="evt-guests" type="number" required min={10} max={3000} inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value)} />
        </Field>
        <Field label="Hall" htmlFor="evt-hall">
          <Select value={hallId} onValueChange={setHallId}>
            <SelectTrigger id="evt-hall"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">No preference, advise me</SelectItem>
              {halls.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Rooms needed for guests" htmlFor="evt-rooms" hint="Family and guests staying over. Enter 0 if none.">
          <Input id="evt-rooms" type="number" min={0} max={300} inputMode="numeric" value={roomsNeeded} onChange={(e) => setRoomsNeeded(e.target.value)} />
        </Field>
      </div>
      <Field label="Anything else we should know" htmlFor="evt-note">
        <Textarea id="evt-note" rows={4} maxLength={2000} placeholder="Ceremonies, food preferences, decor, timings, budget…" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <p className="text-xs text-muted-foreground">This is an enquiry, not a booking. We confirm availability and details with you by phone.</p>
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? 'Sending…' : 'Send enquiry'}
        <Send className="ml-2 h-5 w-5" />
      </Button>
    </form>
  );
}
