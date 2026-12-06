/**
 * Hotel Shanti Palace — application database schema (PostgreSQL).
 *
 * Mirrors the former Firestore collections (see src/lib/types.ts). Primary keys are text so
 * existing Firestore document ids can be kept during the migration.
 *
 * Notes
 *  - Dates the UI treats as plain days (check-in / check-out) are `date` columns, returned as
 *    'YYYY-MM-DD' strings — the same shape the app already uses.
 *  - Money columns are numeric(12,2) read back as JS numbers.
 *  - Category references are deliberately NOT foreign keys: the public site falls back to built-in
 *    categories when none are stored, so a booking may reference a category id that has no row.
 */
import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';

export * from './auth-schema';

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: 'number' });
const createdAt = (name = 'created_at') =>
  timestamp(name, { withTimezone: true }).defaultNow().notNull();

// ---------- Enums ----------
export const roomStatus = pgEnum('room_status', ['available', 'occupied', 'reserved', 'maintenance', 'dirty']);
export const housekeepingStatus = pgEnum('housekeeping_status', ['clean', 'dirty', 'in_progress', 'inspected']);
export const guestSource = pgEnum('guest_source', ['walkin', 'website']);
export const bookingStatus = pgEnum('booking_status', ['reserved', 'checked_in', 'checked_out', 'cancelled', 'no_show']);
export const bookingType = pgEnum('booking_type', ['advance', 'walkin']);
export const bookingSource = pgEnum('booking_source', ['website', 'admin']);
export const paymentType = pgEnum('payment_type', ['advance', 'paylater']);
export const discountType = pgEnum('discount_type', ['percentage', 'fixed']);
export const paymentStatus = pgEnum('payment_status', ['unpaid', 'paid', 'partial', 'void']);
export const paymentMethod = pgEnum('payment_method', ['cash', 'card', 'upi', 'other']);
export const ticketStatus = pgEnum('ticket_status', ['open', 'in_progress', 'resolved']);
export const ticketPriority = pgEnum('ticket_priority', ['low', 'medium', 'high']);
export const enquiryStatus = pgEnum('enquiry_status', ['new', 'read', 'responded']);
export const enquiryKind = pgEnum('enquiry_kind', ['general', 'group_booking', 'event']);

// ---------- Room categories & rooms ----------
export const roomCategories = pgTable('room_categories', {
  id: id(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  basePrice: money('base_price').notNull(),
  maxOccupancy: integer('max_occupancy').notNull(),
  amenities: text('amenities').array().notNull().default([]),
  photoUrl: text('photo_url').notNull().default(''),
  imageHint: text('image_hint').notNull().default(''),
  gallery: jsonb('gallery').$type<{ url: string; hint: string }[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
});

export const rooms = pgTable(
  'rooms',
  {
    id: id(),
    roomNumber: text('room_number').notNull().unique(),
    floor: text('floor').notNull(),
    categoryId: text('category_id').notNull(),
    categoryName: text('category_name').notNull(),
    status: roomStatus('status').notNull().default('available'),
    housekeepingStatus: housekeepingStatus('housekeeping_status').notNull().default('clean'),
    isActive: boolean('is_active').notNull().default(true),
    notes: text('notes'),
    currentBookingId: text('current_booking_id'),
  },
  (t) => [index('rooms_status_idx').on(t.status), index('rooms_category_idx').on(t.categoryId)]
);

// ---------- Guests ----------
export const guests = pgTable(
  'guests',
  {
    id: id(),
    name: text('name').notNull(),
    phone: text('phone').notNull().default(''),
    email: text('email').notNull().default(''),
    idType: text('id_type'),
    idNumber: text('id_number'),
    /** Cloudinary URLs for the ID photos (Firebase Storage was never used for these). */
    idFrontUrl: text('id_front_url'),
    idBackUrl: text('id_back_url'),
    idUploadedAt: timestamp('id_uploaded_at', { withTimezone: true }),
    age: integer('age'),
    address: text('address'),
    nationality: text('nationality'),
    notes: text('notes'),
    tags: text('tags').array(),
    createdAt: createdAt(),
    totalStays: integer('total_stays').notNull().default(0),
    source: guestSource('source').notNull().default('website'),
  },
  (t) => [index('guests_phone_idx').on(t.phone), index('guests_email_idx').on(t.email)]
);

// ---------- Bookings ----------
export type AdditionalGuest = Record<string, unknown>;

export const bookings = pgTable(
  'bookings',
  {
    id: id(),
    guestId: text('guest_id').references(() => guests.id, { onDelete: 'set null' }),
    guestName: text('guest_name').notNull(),
    guestPhone: text('guest_phone').notNull().default(''),
    guestEmail: text('guest_email').notNull().default(''),
    roomId: text('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    roomNumber: text('room_number'),
    categoryId: text('category_id').notNull(),
    categoryName: text('category_name').notNull(),
    checkIn: date('check_in', { mode: 'string' }).notNull(),
    checkOut: date('check_out', { mode: 'string' }).notNull(),
    numberOfNights: integer('number_of_nights').notNull(),
    numberOfGuests: integer('number_of_guests').notNull(),
    numberOfRooms: integer('number_of_rooms').notNull().default(1),
    status: bookingStatus('status').notNull().default('reserved'),
    bookingType: bookingType('booking_type').notNull().default('advance'),
    source: bookingSource('source').notNull().default('website'),
    specialRequests: text('special_requests'),
    createdAt: createdAt(),
    createdBy: text('created_by'),
    earlyCheckIn: boolean('early_check_in'),
    lateCheckOut: boolean('late_check_out'),
    totalPrice: money('total_price'),
    paymentType: paymentType('payment_type'),
    advancePaid: money('advance_paid'),
    /** Extra guests added through the QR check-in page. */
    additionalGuests: jsonb('additional_guests').$type<AdditionalGuest[]>(),
  },
  (t) => [
    index('bookings_status_idx').on(t.status),
    index('bookings_dates_idx').on(t.checkIn, t.checkOut),
    index('bookings_guest_idx').on(t.guestId),
    index('bookings_room_idx').on(t.roomId),
  ]
);

// ---------- Bills ----------
export const bills = pgTable(
  'bills',
  {
    id: id(),
    bookingId: text('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'restrict' }),
    guestId: text('guest_id').notNull(),
    guestName: text('guest_name').notNull(),
    roomNumber: text('room_number'),
    checkIn: date('check_in', { mode: 'string' }).notNull(),
    checkOut: date('check_out', { mode: 'string' }).notNull(),
    numberOfNights: integer('number_of_nights').notNull(),
    roomCharges: money('room_charges').notNull(),
    extraCharges: jsonb('extra_charges').$type<{ name: string; amount: number }[]>(),
    taxRate: numeric('tax_rate', { precision: 6, scale: 2, mode: 'number' }).notNull(),
    taxAmount: money('tax_amount').notNull(),
    serviceChargeRate: numeric('service_charge_rate', { precision: 6, scale: 2, mode: 'number' }),
    serviceChargeAmount: money('service_charge_amount'),
    discountType: discountType('discount_type'),
    discountValue: money('discount_value'),
    discountAmount: money('discount_amount'),
    subtotal: money('subtotal').notNull(),
    totalAmount: money('total_amount').notNull(),
    paymentStatus: paymentStatus('payment_status').notNull().default('unpaid'),
    paymentMethod: paymentMethod('payment_method'),
    paidAmount: money('paid_amount'),
    advancePaid: money('advance_paid'),
    /** Amount paid at checkout (after the advance). */
    finalPaymentAmount: money('final_payment_amount'),
    checkoutPaidAt: timestamp('checkout_paid_at', { withTimezone: true }),
    /** false = draft, true = finalised at checkout. */
    isFinal: boolean('is_final'),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
    generatedBy: text('generated_by'),
  },
  (t) => [index('bills_booking_idx').on(t.bookingId), index('bills_payment_status_idx').on(t.paymentStatus)]
);

// ---------- Maintenance ----------
export const maintenanceTickets = pgTable(
  'maintenance_tickets',
  {
    id: id(),
    roomId: text('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    roomNumber: text('room_number').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    status: ticketStatus('status').notNull().default('open'),
    priority: ticketPriority('priority').notNull().default('medium'),
    raisedBy: text('raised_by').notNull(),
    raisedAt: timestamp('raised_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: text('resolved_by'),
    notes: text('notes'),
  },
  (t) => [index('tickets_status_idx').on(t.status)]
);

// ---------- Enquiries ----------
export const enquiries = pgTable(
  'enquiries',
  {
    id: id(),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email').notNull(),
    message: text('message').notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    status: enquiryStatus('status').notNull().default('new'),
    // What the guest is asking about, and the structured answers (event date, rooms wanted, …).
    kind: enquiryKind('kind').notNull().default('general'),
    details: jsonb('details').$type<Record<string, string | number>>(),
  },
  (t) => [index('enquiries_status_idx').on(t.status)]
);

// ---------- Event halls (weddings, receptions, …) ----------
export const halls = pgTable('halls', {
  id: id(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  /** Seated capacity (banquet style). */
  capacity: integer('capacity').notNull().default(0),
  /** Standing / cocktail capacity, when different. 0 = not stated. */
  floatingCapacity: integer('floating_capacity').notNull().default(0),
  features: text('features').array().notNull().default([]),
  photoUrl: text('photo_url').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

// ---------- Settings (single row, id = 'main') ----------
export const settings = pgTable('settings', {
  id: text('id').primaryKey().default('main'),
  hotelName: text('hotel_name').notNull(),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  logoUrl: text('logo_url'),
  taxRate: numeric('tax_rate', { precision: 6, scale: 2, mode: 'number' }).notNull().default(0),
  serviceChargeRate: numeric('service_charge_rate', { precision: 6, scale: 2, mode: 'number' }).notNull().default(0),
  checkInTime: text('check_in_time').notNull().default('14:00'),
  checkOutTime: text('check_out_time').notNull().default('12:00'),
  seasonalPricing: jsonb('seasonal_pricing').$type<
    { name: string; startDate: string; endDate: string; multiplier: number }[]
  >(),
});
