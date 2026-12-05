/**
 * "Today" for the hotel, which always runs on India time — regardless of the browser's or the
 * server's timezone. Safe on both client and server.
 */
export const HOTEL_TIMEZONE = 'Asia/Kolkata';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: HOTEL_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 'yyyy-MM-dd' of an instant on the hotel's calendar (default: now). */
export function hotelDay(date: Date = new Date()): string {
  return dayFormat.format(date);
}

/** Today on the hotel's calendar, 'yyyy-MM-dd'. */
export const hotelToday = () => hotelDay();

/** The hotel's day `n` days from today, 'yyyy-MM-dd'. */
export function hotelDayOffset(n: number): string {
  const [y, m, d] = hotelToday().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** A 'yyyy-MM-dd' string as a local Date at midnight (for calendars/date-fns), without timezone drift. */
export function dayToLocalDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}
