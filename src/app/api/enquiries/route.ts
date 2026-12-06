import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { enquiries, halls } from '@/db/schema';
import { badRequest, handle, json, readJson } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { notifyStaff } from '@/server/notify';
import { enquiryInput, eventEnquiryInput, groupEnquiryInput } from '@/server/validators';
import { hotelToday } from '@/server/hotel';

type Saved = { name: string; email: string; phone: string; message: string; kind: 'general' | 'group_booking' | 'event'; details: Record<string, string | number> | null; subject: string };

/** Public: contact-form, group-booking and event enquiries. All land in the same admin inbox, tagged by kind. */
export const POST = handle(async (req: Request) => {
  const limited = rateLimit(req, 'enquiry', 5, 10 * 60_000);
  if (limited) return limited;

  const raw = (await readJson(req)) as Record<string, unknown>;
  if (typeof raw?.website === 'string' && raw.website.length > 0) {
    return json({ ok: true }, { status: 201 }); // honeypot
  }

  let saved: Saved;

  if (raw?.kind === 'event') {
    const d = eventEnquiryInput.parse(raw);
    if (d.eventDate < hotelToday()) return badRequest('Pick an event date in the future.');
    let hallName = '';
    if (d.hallId) {
      const [h] = await db.select({ name: halls.name }).from(halls).where(eq(halls.id, d.hallId)).limit(1);
      hallName = h?.name ?? '';
    }
    const lines = [
      `${d.eventType} on ${d.eventDate}`,
      `About ${d.guests} guests`,
      hallName ? `Hall: ${hallName}` : 'Hall: no preference',
      d.roomsNeeded > 0 ? `Rooms for guests: ${d.roomsNeeded}` : 'Rooms for guests: none',
      d.note ? `\n${d.note}` : '',
    ].filter(Boolean);
    saved = {
      name: d.name, email: d.email, phone: d.phone, kind: 'event', message: lines.join('\n'),
      details: { eventType: d.eventType, eventDate: d.eventDate, guests: d.guests, hall: hallName, roomsNeeded: d.roomsNeeded },
      subject: `Event enquiry: ${d.eventType} on ${d.eventDate} (${d.name})`,
    };
  } else if (raw?.kind === 'group_booking') {
    const d = groupEnquiryInput.parse(raw);
    if (d.checkIn < hotelToday()) return badRequest('Check-in date cannot be in the past.');
    const lines = [
      `${d.rooms} rooms for ${d.guests} guests`,
      `${d.checkIn} to ${d.checkOut}`,
      d.roomType ? `Room type: ${d.roomType}` : 'Room type: any',
      d.groupType ? `Group: ${d.groupType}` : '',
      d.note ? `\n${d.note}` : '',
    ].filter(Boolean);
    saved = {
      name: d.name, email: d.email, phone: d.phone, kind: 'group_booking', message: lines.join('\n'),
      details: { rooms: d.rooms, guests: d.guests, checkIn: d.checkIn, checkOut: d.checkOut, roomType: d.roomType, groupType: d.groupType },
      subject: `Group booking: ${d.rooms} rooms, ${d.checkIn} (${d.name})`,
    };
  } else {
    const d = enquiryInput.parse(raw);
    saved = { name: d.name, email: d.email, phone: d.phone, kind: 'general', message: d.message, details: null, subject: `New enquiry from ${d.name}` };
  }

  await db.insert(enquiries).values({
    name: saved.name,
    email: saved.email,
    phone: saved.phone || null,
    message: saved.message,
    kind: saved.kind,
    details: saved.details,
    status: 'new',
  });

  await notifyStaff(
    saved.subject,
    `${saved.name} <${saved.email}>${saved.phone ? ` / ${saved.phone}` : ''}\n\n${saved.message}`
  );

  return json({ ok: true }, { status: 201 });
});
