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
import { MAX_ROOMS_PER_BOOKING, minBookableDate, toDay } from '@/lib/format';
import { ContactFields, Field } from './enquiry-fields';

const GROUP_TYPES = ['Family gathering', 'Wedding party', 'Corporate group', 'Tour group', 'Other'];

export function GroupBookingForm({ categories }: { categories: { id: string; name: string }[] }) {
  const params = useSearchParams();
  const { toast } = useToast();
  const honeypot = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [contact, setContact] = useState({ name: '', phone: '', email: '' });
  const [checkIn, setCheckIn] = useState(params.get('checkin') ?? '');
  const [checkOut, setCheckOut] = useState(params.get('checkout') ?? '');
  const [rooms, setRooms] = useState(params.get('rooms') && Number(params.get('rooms')) > MAX_ROOMS_PER_BOOKING ? (params.get('rooms') as string) : String(MAX_ROOMS_PER_BOOKING + 1));
  const [guests, setGuests] = useState(params.get('guests') ?? '');
  const [roomType, setRoomType] = useState(categories.some((c) => c.id === params.get('roomType')) ? (params.get('roomType') as string) : 'any');
  const [groupType, setGroupType] = useState('');
  const [note, setNote] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await postJson('/api/enquiries', {
        kind: 'group_booking',
        ...contact,
        checkIn,
        checkOut,
        rooms: Number(rooms),
        guests: Number(guests),
        roomType: roomType === 'any' ? '' : (categories.find((c) => c.id === roomType)?.name ?? ''),
        groupType,
        note,
        website: honeypot.current?.value ?? '',
      });
      setDone(true);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not send your request', description: errorMessage(err, 'Please try again, or call us directly.') });
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
        <h3 className="mt-4 text-2xl font-bold">Thank you, we have your request</h3>
        <p className="mt-2 text-muted-foreground">Our team will check availability for your dates and call you with options and a group rate.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Honeypot ref={honeypot} />
      <ContactFields values={contact} onChange={(k, v) => setContact((c) => ({ ...c, [k]: v }))} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Check-in date" htmlFor="grp-in">
          <Input id="grp-in" type="date" required min={toDay(minBookableDate())} value={checkIn} onChange={(e) => { setCheckIn(e.target.value); if (checkOut && e.target.value >= checkOut) setCheckOut(''); }} />
        </Field>
        <Field label="Check-out date" htmlFor="grp-out">
          <Input id="grp-out" type="date" required min={checkIn || toDay(minBookableDate())} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </Field>
        <Field label="Rooms needed" htmlFor="grp-rooms" hint={`Online booking covers up to ${MAX_ROOMS_PER_BOOKING} rooms.`}>
          <Input id="grp-rooms" type="number" required min={1} max={300} inputMode="numeric" value={rooms} onChange={(e) => setRooms(e.target.value)} />
        </Field>
        <Field label="Number of guests" htmlFor="grp-guests">
          <Input id="grp-guests" type="number" required min={1} max={1000} inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value)} />
        </Field>
        <Field label="Room type" htmlFor="grp-type">
          <Select value={roomType} onValueChange={setRoomType}>
            <SelectTrigger id="grp-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any, or a mix</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="What is the group?" htmlFor="grp-kind">
          <Select value={groupType || 'none'} onValueChange={(v) => setGroupType(v === 'none' ? '' : v)}>
            <SelectTrigger id="grp-kind"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Prefer not to say</SelectItem>
              {GROUP_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Anything else we should know" htmlFor="grp-note">
        <Textarea id="grp-note" rows={4} maxLength={2000} placeholder="Arrival times, meals, budget, special needs…" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <p className="text-xs text-muted-foreground">This is a request, not a confirmed booking. We confirm availability and the rate with you by phone.</p>
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? 'Sending…' : 'Request group booking'}
        <Send className="ml-2 h-5 w-5" />
      </Button>
    </form>
  );
}
