import * as z from 'zod';
import { format } from 'date-fns';
import { hotelToday } from './hotel-time';

/** Mirrors the limits the server enforces (src/server/validators.ts), so guests get specific messages. */
const PHONE_RE = /^[0-9+()\-\s]{10,20}$/;
const MAX_ONLINE_NIGHTS = 60;
const dayString = (d: Date) => format(d, 'yyyy-MM-dd');

export type CapacityRoom = { id: string; name?: string; maxOccupancy: number };

/**
 * Public booking form. Pass the bookable categories to also check that the party fits:
 * numberOfGuests <= room.maxOccupancy * numberOfRooms.
 */
export function createBookingFormSchema(rooms?: CapacityRoom[]) {
  return z
    .object({
      guestName: z.string().trim().min(2, { message: 'Full name must be at least 2 characters.' }).max(100, { message: 'Name is too long.' }),
      guestPhone: z
        .string()
        .trim()
        .regex(PHONE_RE, { message: 'Please enter a valid phone number (10-20 characters: digits, +, spaces, - or brackets).' }),
      guestEmail: z.string().trim().email({ message: 'Please enter a valid email address.' }).max(200, { message: 'Email is too long.' }),
      numberOfGuests: z.coerce.number().int().min(1, { message: 'At least one guest is required.' }).max(30, { message: 'Please contact us for groups larger than 30.' }),
      numberOfRooms: z.coerce.number().int().min(1).max(10).default(1),
      specialRequests: z.string().max(1000, { message: 'Special requests can be at most 1000 characters.' }).optional(),

      checkIn: z.date({ required_error: 'Check-in date is required.' }),
      checkOut: z.date({ required_error: 'Check-out date is required.' }),

      categoryId: z.string({ required_error: 'Please select a room category.' }).min(1, { message: 'Please select a room category.' }),
    })
    .superRefine((data, ctx) => {
      if (dayString(data.checkIn) < hotelToday()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Check-in date cannot be in the past.', path: ['checkIn'] });
      }
      if (data.checkIn >= data.checkOut) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Check-out date must be after check-in date.', path: ['checkOut'] });
      } else {
        const nights = Math.round(
          (Date.parse(`${dayString(data.checkOut)}T00:00:00Z`) - Date.parse(`${dayString(data.checkIn)}T00:00:00Z`)) / 86_400_000
        );
        if (nights > MAX_ONLINE_NIGHTS) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Online bookings are limited to ${MAX_ONLINE_NIGHTS} nights. Please contact us for longer stays.`,
            path: ['checkOut'],
          });
        }
      }
      const room = rooms?.find((r) => r.id === data.categoryId);
      if (room && data.numberOfGuests > room.maxOccupancy * data.numberOfRooms) {
        const perRoom = room.maxOccupancy;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${room.name ?? 'This room'} sleeps up to ${perRoom} guest${perRoom > 1 ? 's' : ''} per room, so ${data.numberOfRooms} room${data.numberOfRooms > 1 ? 's' : ''} fit${data.numberOfRooms > 1 ? '' : 's'} ${perRoom * data.numberOfRooms} guest${perRoom * data.numberOfRooms > 1 ? 's' : ''} at most. Add rooms, reduce guests, or pick a larger room.`,
          path: ['categoryId'],
        });
      }
    });
}

/** Same checks without the capacity rule (no room data). */
export const BookingFormSchema = createBookingFormSchema();

export type BookingFormData = z.infer<typeof BookingFormSchema>;

export const EnquiryFormSchema = z.object({
  name: z.string().trim().min(2, { message: 'Full name must be at least 2 characters.' }).max(100, { message: 'Name is too long.' }),
  phone: z.string().trim().max(20, { message: 'Phone number can be at most 20 characters.' }).optional(),
  email: z.string().trim().email({ message: 'Please enter a valid email address.' }).max(200, { message: 'Email is too long.' }),
  message: z
    .string()
    .trim()
    .min(10, { message: 'Message must be at least 10 characters.' })
    .max(3000, { message: 'Message can be at most 3000 characters.' }),
});

export type EnquiryFormData = z.infer<typeof EnquiryFormSchema>;


export const LoginFormSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address." }),
  password: z.string().min(6, { message: "Password must be at least 6 characters." }),
  rememberMe: z.boolean().optional(),
});

export type LoginFormData = z.infer<typeof LoginFormSchema>;

export const AdminBookingFormSchema = z.object({
  guestName: z.string().min(2, { message: "Full name must be at least 2 characters." }),
  // Walk-ins often have no email; legacy bookings may carry short/odd phone numbers.
  guestPhone: z.string().trim().min(5, { message: "Please enter a valid phone number." }),
  guestEmail: z.string().trim().email({ message: "Please enter a valid email address." }).optional().or(z.literal('')),
  numberOfGuests: z.coerce.number().int({ message: "Guests must be a whole number." }).min(1, { message: "At least one guest is required." }),
  numberOfRooms: z.coerce.number().min(1).max(10).default(1),
  categoryId: z.string({ required_error: "Please select a room category." }).min(1),
  checkIn: z.date({ required_error: "Check-in date is required." }),
  checkOut: z.date({ required_error: "Check-out date is required." }),
  specialRequests: z.string().optional(),
  bookingType: z.enum(['advance', 'walkin']),
}).refine(data => data.checkIn < data.checkOut, {
  message: "Check-out date must be after check-in date.",
  path: ["checkOut"],
});

export type AdminBookingFormData = z.infer<typeof AdminBookingFormSchema>;

export const RoomFormSchema = z.object({
  roomNumber: z.string().min(1, { message: "Room number is required." }),
  floor: z.string().min(1, { message: "Floor is required." }),
  categoryId: z.string({ required_error: "Please select a room category." }),
  status: z.enum(['available', 'occupied', 'reserved', 'maintenance', 'dirty']),
  housekeepingStatus: z.enum(['clean', 'dirty', 'in_progress', 'inspected']),
  notes: z.string().optional(),
});

export type RoomFormData = z.infer<typeof RoomFormSchema>;
