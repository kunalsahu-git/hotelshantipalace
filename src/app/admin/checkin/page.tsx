'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format, differenceInCalendarDays, parseISO } from 'date-fns';
import { LogIn, LogOut, UserCheck, UserX, CheckCircle2, Plus, XCircle, AlertTriangle } from 'lucide-react';

import { admin, useAdminCollection } from '@/lib/admin-api';
import { errorMessage } from '@/lib/api-client';
import { hotelToday, hotelDayOffset, dayToLocalDate } from '@/lib/hotel-time';
import type { Bill, Booking, Room } from '@/lib/types';
import { useRoomCategories } from '@/hooks/use-room-categories';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { CheckInWizard } from '@/components/admin/checkin-wizard';
import { ConfirmActionDialog } from '@/components/admin/confirm-action-dialog';

type BookingWithId = Booking & { id: string };
type RoomWithId = Room & { id: string };

// ─── Booking Row ──────────────────────────────────────────────────────────────

function BookingRow({
  booking,
  action,
  today,
  onAction,
  onCancel,
  onNoShow,
  isLoading,
}: {
  booking: BookingWithId;
  action: 'checkin' | 'checkout';
  today: string;
  onAction: (b: BookingWithId) => void;
  onCancel?: (b: BookingWithId) => void;
  onNoShow?: (b: BookingWithId) => void;
  isLoading: boolean;
}) {
  const overdue = action === 'checkin' ? booking.checkIn < today : booking.checkOut < today;
  const lateDays = overdue
    ? differenceInCalendarDays(dayToLocalDate(today), dayToLocalDate(action === 'checkin' ? booking.checkIn : booking.checkOut))
    : 0;
  return (
    <TableRow className={isLoading ? 'opacity-50' : ''}>
      <TableCell>
        <div className="font-medium">
          {booking.guestName}
          {overdue && (
            <Badge variant="destructive" className="ml-2" title={`${lateDays} day${lateDays !== 1 ? 's' : ''} overdue`}>Overdue</Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{booking.guestPhone}</div>
      </TableCell>
      <TableCell className="text-sm">{booking.categoryName}</TableCell>
      <TableCell className="text-sm">
        {booking.roomNumber ? (
          <span className="font-semibold">Room {booking.roomNumber}</span>
        ) : (
          <span className="text-muted-foreground italic">Not assigned</span>
        )}
      </TableCell>
      <TableCell className="text-sm">
        {booking.numberOfNights} night{booking.numberOfNights > 1 ? 's' : ''}
        <div className="text-xs text-muted-foreground">
          {format(parseISO(booking.checkIn), 'dd MMM')} – {format(parseISO(booking.checkOut), 'dd MMM')}
        </div>
      </TableCell>
      <TableCell className="text-sm">{booking.numberOfGuests} guest{booking.numberOfGuests > 1 ? 's' : ''} · {booking.numberOfRooms ?? 1} room{(booking.numberOfRooms ?? 1) > 1 ? 's' : ''}</TableCell>
      <TableCell className="text-right">
        <div className="flex gap-1 justify-end">
          {action === 'checkin' && onNoShow && overdue && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onNoShow(booking)}
              disabled={isLoading}
              title="Mark as No-Show"
              aria-label={`Mark ${booking.guestName} as no-show`}
              className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
            >
              <AlertTriangle className="h-4 w-4" />
            </Button>
          )}
          {action === 'checkin' && onCancel && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onCancel(booking)}
              disabled={isLoading}
              title="Cancel booking"
              aria-label={`Cancel booking for ${booking.guestName}`}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <XCircle className="h-4 w-4" />
            </Button>
          )}
          <Button
            size="sm"
            variant={action === 'checkin' ? 'default' : 'outline'}
            onClick={() => onAction(booking)}
            disabled={isLoading}
          >
            {action === 'checkin' ? (
              <><LogIn className="h-3.5 w-3.5 mr-1" /> Check In</>
            ) : (
              <><LogOut className="h-3.5 w-3.5 mr-1" /> Check Out</>
            )}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

// ─── Walk-in Dialog ───────────────────────────────────────────────────────────

function WalkInDialog({
  open,
  onOpenChange,
  rooms,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  rooms: RoomWithId[];
  onCreated: () => void;
}) {
  const { toast } = useToast();
  const { categories } = useRoomCategories();
  const activeCategories = useMemo(() => categories.filter(c => c.isActive), [categories]);

  // Dates are worked out each time the dialog opens, so a page left open overnight is never stale.
  const [today, setToday] = useState(hotelToday);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [checkOut, setCheckOut] = useState(() => hotelDayOffset(1));
  const [numberOfGuests, setNumberOfGuests] = useState(1);
  const [specialRequests, setSpecialRequests] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setToday(hotelToday());
    setCheckOut(hotelDayOffset(1));
    setGuestName(''); setGuestPhone(''); setGuestEmail('');
    setRoomId(''); setNumberOfGuests(1); setSpecialRequests('');
  }, [open]);

  // Pick the first active category once categories are known (or if the chosen one disappears).
  useEffect(() => {
    if (!activeCategories.some(c => c.id === categoryId)) setCategoryId(activeCategories[0]?.id ?? '');
  }, [activeCategories, categoryId]);

  const selectedCategory = activeCategories.find(c => c.id === categoryId);
  const tomorrow = hotelDayOffset(1);
  const numberOfNights = checkOut > today
    ? differenceInCalendarDays(dayToLocalDate(checkOut), dayToLocalDate(today))
    : 0;
  const totalPrice = (selectedCategory?.basePrice ?? 0) * numberOfNights;

  // Rooms that can take a guest right now: active, available and cleaned.
  const roomChoices = useMemo(
    () => rooms.filter(r =>
      r.isActive && r.status === 'available' && r.categoryId === categoryId &&
      (r.housekeepingStatus === 'clean' || r.housekeepingStatus === 'inspected')
    ),
    [rooms, categoryId]
  );
  useEffect(() => {
    if (roomId && !roomChoices.some(r => r.id === roomId)) setRoomId('');
  }, [roomChoices, roomId]);

  const handleCreate = async () => {
    if (saving) return;
    if (!guestName.trim() || !guestPhone.trim()) {
      toast({ variant: 'destructive', title: 'Error', description: 'Guest name and phone are required.' });
      return;
    }
    if (!categoryId) {
      toast({ variant: 'destructive', title: 'Error', description: 'Select a room category.' });
      return;
    }
    if (!checkOut || checkOut <= today) {
      toast({ variant: 'destructive', title: 'Error', description: 'Check-out must be after today.' });
      return;
    }
    if (!Number.isInteger(numberOfGuests) || numberOfGuests < 1 ||
        (selectedCategory && numberOfGuests > selectedCategory.maxOccupancy)) {
      toast({ variant: 'destructive', title: 'Error', description: `Guests must be between 1 and ${selectedCategory?.maxOccupancy ?? 1}.` });
      return;
    }

    setSaving(true);
    try {
      // Guest profile (found by phone number or created) and booking are saved together on the server.
      // With a room chosen the guest is checked in immediately; otherwise it is a reservation for today.
      await admin.createBooking({
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim() || undefined,
        numberOfGuests,
        categoryId,
        checkIn: today,
        checkOut,
        specialRequests: specialRequests.trim(),
        bookingType: 'walkin',
        instantRoomId: roomId || undefined,
      });

      const room = rooms.find(r => r.id === roomId);
      toast(room
        ? { title: 'Walk-in Checked In', description: `${guestName.trim()} checked in to Room ${room.roomNumber}.` }
        : { title: 'Booking Created', description: `${guestName.trim()} added to today's arrivals.` });
      onCreated();
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Failed to create walk-in booking.') });
    } finally {
      setSaving(false);
    }
  };

  const checkInNow = !!roomId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Walk-in Booking</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label htmlFor="wi-name">Guest Name *</Label>
              <Input id="wi-name" value={guestName} onChange={e => setGuestName(e.target.value)} placeholder="Full name" />
            </div>
            <div>
              <Label htmlFor="wi-phone">Phone *</Label>
              <Input id="wi-phone" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} placeholder="+91..." />
            </div>
            <div>
              <Label htmlFor="wi-email">Email</Label>
              <Input id="wi-email" value={guestEmail} onChange={e => setGuestEmail(e.target.value)} type="email" placeholder="Optional" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="wi-category">Room Category</Label>
              <select
                id="wi-category"
                value={categoryId}
                onChange={e => setCategoryId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {activeCategories.map(c => (
                  <option key={c.id} value={c.id}>{c.name} — ₹{c.basePrice.toLocaleString('en-IN')}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="wi-guests">Number of Guests</Label>
              <Input
                id="wi-guests"
                type="number"
                min={1}
                step={1}
                max={selectedCategory?.maxOccupancy ?? 4}
                value={numberOfGuests}
                onChange={e => setNumberOfGuests(parseInt(e.target.value) || 0)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="wi-room">Room (optional)</Label>
            <select
              id="wi-room"
              value={roomId}
              onChange={e => setRoomId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Assign later — create booking only</option>
              {roomChoices.map(r => (
                <option key={r.id} value={r.id}>Room {r.roomNumber} · {r.floor}</option>
              ))}
            </select>
            {roomChoices.length === 0 && (
              <p className="text-xs text-muted-foreground mt-1">No clean, available rooms in this category right now.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="wi-checkin">Check-in</Label>
              <Input id="wi-checkin" value={today} disabled className="bg-muted" />
            </div>
            <div>
              <Label htmlFor="wi-checkout">Check-out</Label>
              <Input
                id="wi-checkout"
                type="date"
                value={checkOut}
                min={tomorrow}
                onChange={e => setCheckOut(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="wi-requests">Special Requests</Label>
            <Input id="wi-requests" value={specialRequests} onChange={e => setSpecialRequests(e.target.value)} placeholder="Optional" />
          </div>

          {/* Summary */}
          <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Duration:</span>
              <span>{numberOfNights} night{numberOfNights !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Estimated total:</span>
              <span>₹{totalPrice.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleCreate} disabled={saving}>
            {saving ? (checkInNow ? 'Checking in...' : 'Creating...') : (checkInNow ? 'Create & Check In' : 'Create Booking')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CheckinPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [checkInBooking, setCheckInBooking] = useState<BookingWithId | null>(null);
  const [checkOutDone, setCheckOutDone] = useState<BookingWithId | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: 'cancel' | 'noshow' | 'checkout'; booking: BookingWithId } | null>(null);

  const { data: bookings, isLoading: bookingsLoading, error: bookingsError, refresh: refreshBookings } =
    useAdminCollection<Booking>('bookings', { sort: 'checkIn', dir: 'asc' });
  const { data: rooms } = useAdminCollection<Room>('rooms');
  const { data: bills } = useAdminCollection<Bill>('bills', { refreshMs: 60_000 });

  const today = hotelToday();

  // Arrivals: reserved with check-in today or earlier (earlier = overdue).
  const todayArrivals = useMemo(
    () => (bookings?.filter(b => b.checkIn <= today && b.status === 'reserved') as BookingWithId[]) ?? [],
    [bookings, today]
  );

  // Departures: checked in with check-out today or earlier (earlier = overdue).
  const todayDepartures = useMemo(
    () => (bookings?.filter(b => b.checkOut <= today && b.status === 'checked_in') as BookingWithId[]) ?? [],
    [bookings, today]
  );

  const roomList = useMemo(() => (rooms ?? []) as RoomWithId[], [rooms]);
  const availableRooms = useMemo(
    () => roomList.filter(r => r.status === 'available' && r.isActive),
    [roomList]
  );

  const billByBooking = useMemo(() => {
    const m = new Map<string, Bill>();
    (bills ?? []).forEach(b => { if (b.paymentStatus !== 'void') m.set(b.bookingId, b); });
    return m;
  }, [bills]);

  const handleCheckInClick = (booking: BookingWithId) => {
    setCheckInBooking(booking);
  };

  const handleCheckInConfirm = async (booking: BookingWithId, room: RoomWithId, paymentType: 'advance' | 'paylater', advanceAmount?: number) => {
    if (loadingId) return;
    setLoadingId(booking.id);
    try {
      // The advance amount must travel with the check-in: the server records it and starts the draft bill.
      await admin.checkIn({ bookingId: booking.id, roomId: room.id, paymentType, advanceAmount });
      toast({
        title: 'Checked In',
        description: paymentType === 'advance' && advanceAmount
          ? `${booking.guestName} → Room ${room.roomNumber}. Advance ₹${advanceAmount} collected. Draft bill created.`
          : `${booking.guestName} → Room ${room.roomNumber}. Payment: Pay at Checkout.`
      });
      setCheckInBooking(null);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Check-in failed. Try again.') });
    } finally {
      setLoadingId(null);
    }
  };

  const handleCheckOut = async (booking: BookingWithId) => {
    setLoadingId(booking.id);
    try {
      const { hasDraftBill } = await admin.checkOut(booking.id);
      if (hasDraftBill) {
        // A draft bill already exists (advance taken at check-in): go finalise it instead of making a second bill.
        router.push(`/admin/bills?bookingId=${booking.id}`);
      } else {
        setCheckOutDone(booking);
      }
    } catch (err) {
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Check-out failed. Try again.') });
    } finally {
      setLoadingId(null);
    }
  };

  const handleCancel = async (booking: BookingWithId) => {
    setLoadingId(booking.id);
    try {
      await admin.cancelBooking(booking.id);
      toast({ title: 'Booking Cancelled', description: `Booking for ${booking.guestName} cancelled.` });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Cancellation failed.') });
    } finally {
      setLoadingId(null);
    }
  };

  const handleNoShow = async (booking: BookingWithId) => {
    setLoadingId(booking.id);
    try {
      await admin.update('bookings', booking.id, { status: 'no_show' });
      toast({ title: 'Marked No-Show', description: `${booking.guestName} did not arrive.` });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Failed to update booking.') });
    } finally {
      setLoadingId(null);
    }
  };

  const skeletonRows = [...Array(3)].map((_, i) => (
    <TableRow key={i}>
      <TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell>
    </TableRow>
  ));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">Check-in / Check-out</h1>
          <p className="text-muted-foreground mt-1">Today — {format(dayToLocalDate(today), 'EEEE, dd MMMM yyyy')}</p>
        </div>
        <Button onClick={() => setWalkInOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> Walk-in
        </Button>
      </div>

      {bookingsError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Could not load bookings</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{bookingsError.message || 'Something went wrong.'}</span>
            <Button variant="outline" size="sm" onClick={() => void refreshBookings()}>Retry</Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <UserCheck className="h-9 w-9 text-primary opacity-80" />
            <div>
              <p className="text-xs text-muted-foreground">Pending Arrivals</p>
              <p className="text-3xl font-bold">{todayArrivals.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <UserX className="h-9 w-9 text-orange-500 opacity-80" />
            <div>
              <p className="text-xs text-muted-foreground">Pending Departures</p>
              <p className="text-3xl font-bold">{todayDepartures.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Arrivals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LogIn className="h-5 w-5 text-primary" /> Arrivals
          </CardTitle>
          <CardDescription>Reserved bookings with check-in today or earlier (earlier ones are overdue).</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Nights</TableHead>
                <TableHead>Guests</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookingsLoading && skeletonRows}
              {!bookingsLoading && !bookingsError && todayArrivals.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                    No arrivals pending for today.
                  </TableCell>
                </TableRow>
              )}
              {todayArrivals.map(b => (
                <BookingRow
                  key={b.id}
                  booking={b}
                  action="checkin"
                  today={today}
                  onAction={handleCheckInClick}
                  onCancel={bk => setConfirm({ kind: 'cancel', booking: bk })}
                  onNoShow={bk => setConfirm({ kind: 'noshow', booking: bk })}
                  isLoading={loadingId === b.id}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Departures */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LogOut className="h-5 w-5 text-orange-500" /> Departures
          </CardTitle>
          <CardDescription>Checked-in guests with check-out today or earlier (earlier ones are overdue).</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Nights</TableHead>
                <TableHead>Guests</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookingsLoading && skeletonRows}
              {!bookingsLoading && !bookingsError && todayDepartures.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                    No departures pending for today.
                  </TableCell>
                </TableRow>
              )}
              {todayDepartures.map(b => (
                <BookingRow
                  key={b.id}
                  booking={b}
                  action="checkout"
                  today={today}
                  onAction={bk => setConfirm({ kind: 'checkout', booking: bk })}
                  isLoading={loadingId === b.id}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Walk-in Dialog */}
      <WalkInDialog
        open={walkInOpen}
        onOpenChange={setWalkInOpen}
        rooms={roomList}
        onCreated={() => {}}
      />

      {/* Check-in Wizard */}
      {checkInBooking && (
        <CheckInWizard
          booking={checkInBooking}
          availableRooms={availableRooms}
          open={!!checkInBooking}
          onOpenChange={open => !open && setCheckInBooking(null)}
          onConfirm={handleCheckInConfirm}
          isLoading={!!loadingId}
        />
      )}

      {/* Confirmation for destructive actions */}
      <ConfirmActionDialog
        open={!!confirm}
        onOpenChange={open => !open && setConfirm(null)}
        title={
          confirm?.kind === 'cancel' ? 'Cancel this booking?'
            : confirm?.kind === 'noshow' ? 'Mark as no-show?'
            : 'Check out this guest?'
        }
        description={confirm && (
          <>
            <p>
              <strong className="text-foreground">{confirm.booking.guestName}</strong>
              {confirm.booking.roomNumber ? ` · Room ${confirm.booking.roomNumber}` : ''}
              {' · '}{format(parseISO(confirm.booking.checkIn), 'dd MMM')} – {format(parseISO(confirm.booking.checkOut), 'dd MMM yyyy')}
            </p>
            {confirm.kind === 'cancel' && <p>The booking will be cancelled and cannot be reopened.</p>}
            {confirm.kind === 'noshow' && <p>The guest did not arrive. This cannot be undone.</p>}
            {confirm.kind === 'checkout' && (() => {
              const bill = billByBooking.get(confirm.booking.id);
              if (bill && !bill.isFinal) return <p>A draft bill exists (advance ₹{(bill.advancePaid ?? 0).toLocaleString('en-IN')}). You will be taken to finalise it. The room is released now.</p>;
              if (bill) return <p>The bill is already finalised. The room is released now.</p>;
              return <p>There is no bill for this stay yet. The room is released now; you can generate the bill right after.</p>;
            })()}
          </>
        )}
        confirmLabel={confirm?.kind === 'cancel' ? 'Cancel booking' : confirm?.kind === 'noshow' ? 'Mark no-show' : 'Check out'}
        cancelLabel="Go back"
        destructive={confirm?.kind !== 'checkout'}
        onConfirm={() => {
          if (!confirm) return;
          const { kind, booking } = confirm;
          setConfirm(null);
          if (kind === 'cancel') void handleCancel(booking);
          else if (kind === 'noshow') void handleNoShow(booking);
          else void handleCheckOut(booking);
        }}
      />

      {/* Post-Checkout Bill Prompt */}
      <Dialog open={!!checkOutDone} onOpenChange={open => !open && setCheckOutDone(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              Checked Out
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              <strong className="text-foreground">{checkOutDone?.guestName}</strong> has been checked out
              {checkOutDone?.roomNumber ? ` from Room ${checkOutDone.roomNumber}` : ''}.
            </p>
            <p>Would you like to generate a bill for this stay?</p>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setCheckOutDone(null)}>Later</Button>
            <Button asChild onClick={() => setCheckOutDone(null)}>
              <Link href={`/admin/bills?bookingId=${checkOutDone?.id}`}>Generate Bill</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
