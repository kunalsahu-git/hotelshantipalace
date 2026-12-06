import * as z from 'zod';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
export const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}, 'Invalid date');

/** Public website booking. Price and night count are computed on the server, never trusted. */
export const publicBookingInput = z
  .object({
    guestName: text(2, 100),
    guestPhone: z.string().trim().min(10).max(20).regex(/^[0-9+()\-\s]+$/, 'Invalid phone number'),
    guestEmail: z.string().trim().toLowerCase().email().max(200),
    numberOfGuests: z.coerce.number().int().min(1).max(30),
    numberOfRooms: z.coerce.number().int().min(1).max(10).default(1),
    specialRequests: z.string().trim().max(1000).optional().default(''),
    categoryId: text(1, 100),
    checkIn: isoDay,
    checkOut: isoDay,
    /** Honeypot: real users never fill this in (it is hidden in the form). */
    website: z.string().max(0).optional(),
  })
  .refine((d) => d.checkIn < d.checkOut, { message: 'Check-out must be after check-in', path: ['checkOut'] });

export const enquiryInput = z.object({
  name: text(2, 100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().max(20).optional().default(''),
  message: text(10, 3000),
  website: z.string().max(0).optional(),
});

export const EVENT_TYPES = ['Wedding', 'Reception', 'Engagement', 'Birthday or anniversary', 'Corporate event', 'Other celebration'] as const;

const contact = {
  name: text(2, 100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().min(10, 'Enter a phone number we can call.').max(20).regex(/^[0-9+()\-\s]+$/, 'Invalid phone number'),
  note: z.string().trim().max(2000).optional().default(''),
  website: z.string().max(0).optional(),
};

/** Public: enquiry for a wedding, reception or other event in one of the halls. */
export const eventEnquiryInput = z.object({
  kind: z.literal('event'),
  ...contact,
  eventType: z.enum(EVENT_TYPES),
  eventDate: isoDay,
  guests: z.coerce.number().int().min(10, 'Tell us roughly how many guests (at least 10).').max(3000),
  hallId: z.string().trim().max(100).optional().default(''),
  roomsNeeded: z.coerce.number().int().min(0).max(300).optional().default(0),
});

/** Public: request for more rooms than the online booking allows. */
export const groupEnquiryInput = z
  .object({
    kind: z.literal('group_booking'),
    ...contact,
    checkIn: isoDay,
    checkOut: isoDay,
    rooms: z.coerce.number().int().min(1).max(300),
    guests: z.coerce.number().int().min(1).max(1000),
    roomType: z.string().trim().max(100).optional().default(''),
    groupType: z.string().trim().max(100).optional().default(''),
  })
  .refine((d) => d.checkIn < d.checkOut, { message: 'Check-out must be after check-in', path: ['checkOut'] });

const idType = z.enum(['aadhaar', 'passport', 'driving_license', 'voter_id', 'pan', 'other']).or(text(1, 40));

export const checkinPrimaryInput = z.object({
  age: z.coerce.number().int().min(1).max(120),
  idType,
  idNumber: text(3, 40),
  idFrontUrl: z.string().url().max(500),
  idBackUrl: z.string().url().max(500).optional(),
});

export const checkinAdditionalInput = z.object({
  name: text(1, 100),
  age: z.coerce.number().int().min(0).max(120).nullable().optional(),
  idType: idType.nullable().optional(),
  idNumber: z.string().trim().max(40).nullable().optional(),
  idFrontUrl: z.string().url().max(500).optional(),
  idBackUrl: z.string().url().max(500).optional(),
});

export const checkinSubmitInput = z.object({
  primary: checkinPrimaryInput,
  additional: z.array(checkinAdditionalInput).max(29).default([]),
});

export const signUploadInput = z.object({
  side: z.enum(['front', 'back']),
  guestIndex: z.coerce.number().int().min(0).max(29).default(0),
});

export const billIdsInput = z.array(z.string().trim().min(1).max(64)).min(1).max(100);
