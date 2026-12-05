'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addDays } from 'date-fns';
import { Calendar as CalendarIcon, Users, Hotel, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import type { RoomCategory } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { useAvailability } from '@/hooks/use-availability';
import {
  MAX_ROOMS_PER_BOOKING,
  capacityFor,
  estimateStay,
  formatDate,
  formatINR,
  minBookableDate,
  nightsBetween,
  parseDayParam,
  parseIntParam,
  toDay,
  type Pricing,
} from '@/lib/format';

const ROOM_OPTIONS = Array.from({ length: MAX_ROOMS_PER_BOOKING }, (_, i) => i + 1);

export function RoomBookingWidget({ room, pricing }: { room: RoomCategory; pricing: Pricing }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [checkInDate, setCheckInDate] = useState<Date | undefined>(() => parseDayParam(searchParams.get('checkin')));
  const [checkOutDate, setCheckOutDate] = useState<Date | undefined>(() => {
    const checkIn = parseDayParam(searchParams.get('checkin'));
    const checkOut = parseDayParam(searchParams.get('checkout'));
    return checkIn && checkOut && checkOut > checkIn ? checkOut : undefined;
  });
  const [roomCount, setRoomCount] = useState<number>(() => parseIntParam(searchParams.get('rooms'), 1, MAX_ROOMS_PER_BOOKING, 1));
  const [requestedGuests, setRequestedGuests] = useState<number>(() => parseIntParam(searchParams.get('guests'), 1, 30, 2));

  const minDate = minBookableDate();

  // The guest list only offers what the chosen number of rooms can hold, and the selected value is
  // always one of those options.
  const maxGuests = capacityFor(room.maxOccupancy, roomCount);
  const guests = Math.min(Math.max(1, requestedGuests), maxGuests);
  const guestOptions = Array.from({ length: maxGuests }, (_, i) => i + 1);

  const { state: availability } = useAvailability({
    categoryId: room.id,
    checkIn: checkInDate ? toDay(checkInDate) : undefined,
    checkOut: checkOutDate ? toDay(checkOutDate) : undefined,
    rooms: roomCount,
  });
  const datesChosen = !!(checkInDate && checkOutDate);
  const notAvailable = datesChosen && availability === 'unavailable';

  const nights = checkInDate && checkOutDate ? nightsBetween(checkInDate, checkOutDate) : 0;
  const estimate = nights > 0 ? estimateStay(room.basePrice, nights, roomCount, pricing) : null;

  const handleCheckIn = (date?: Date) => {
    setCheckInDate(date);
    // Check-out must stay after check-in.
    if (date && checkOutDate && checkOutDate <= date) setCheckOutDate(undefined);
  };

  const handleBookNow = () => {
    if (!checkInDate || !checkOutDate) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please select check-in and check-out dates.',
      });
      return;
    }
    if (notAvailable) {
      toast({
        variant: 'destructive',
        title: 'Room Not Available',
        description: 'This room is not available for the selected dates.',
      });
      return;
    }

    const params = new URLSearchParams();
    params.append('checkin', toDay(checkInDate));
    params.append('checkout', toDay(checkOutDate));
    params.append('guests', String(guests));
    params.append('rooms', String(roomCount));
    params.append('roomType', room.id);

    router.push(`/book?${params.toString()}`);
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex justify-between items-baseline">
            <p className="text-3xl font-bold text-primary">{formatINR(room.basePrice)}</p>
            <p className="text-muted-foreground">/night per room</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="check-in" className="text-sm font-medium text-muted-foreground">Check-in</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="check-in"
                  variant={"outline"}
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !checkInDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {checkInDate ? formatDate(checkInDate) : <span>Pick date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={checkInDate}
                  onSelect={handleCheckIn}
                  autoFocus
                  defaultMonth={checkInDate ?? minDate}
                  disabled={(date) => date < minDate}
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <label htmlFor="check-out" className="text-sm font-medium text-muted-foreground">Check-out</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="check-out"
                  variant={"outline"}
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !checkOutDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {checkOutDate ? formatDate(checkOutDate) : <span>Pick date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={checkOutDate}
                  onSelect={setCheckOutDate}
                  defaultMonth={checkOutDate ?? checkInDate ?? minDate}
                  disabled={(date) => date < (checkInDate ? addDays(checkInDate, 1) : addDays(minDate, 1))}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="rooms" className="text-sm font-medium text-muted-foreground">Rooms</label>
            <Select value={String(roomCount)} onValueChange={(v) => setRoomCount(parseInt(v, 10))}>
              <SelectTrigger id="rooms">
                <Hotel className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Rooms" />
              </SelectTrigger>
              <SelectContent>
                {ROOM_OPTIONS.map((r) => (
                  <SelectItem key={r} value={String(r)}>{r} Room{r > 1 ? 's' : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label htmlFor="guests" className="text-sm font-medium text-muted-foreground">Guests</label>
            <Select value={String(guests)} onValueChange={(v) => setRequestedGuests(parseInt(v, 10))}>
              <SelectTrigger id="guests">
                <Users className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Select guests" />
              </SelectTrigger>
              <SelectContent>
                {guestOptions.map((g) => (
                  <SelectItem key={g} value={String(g)}>{g} Guest{g > 1 ? 's' : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {datesChosen && availability === 'available' && (
          <div className="flex items-center gap-2 text-green-700 font-semibold pt-2" role="status">
            <CheckCircle className="w-5 h-5" />
            <span>Available for selected dates</span>
          </div>
        )}
        {notAvailable && (
          <div className="flex items-center gap-2 text-destructive font-semibold pt-2" role="status">
            <XCircle className="w-5 h-5" />
            <span>Not available for these dates</span>
          </div>
        )}

        <Button onClick={handleBookNow} size="lg" className="w-full h-12 text-base font-bold" disabled={notAvailable}>
          Reserve
        </Button>
        <p className="text-xs text-muted-foreground text-center">No payment needed online. Pay at the hotel.</p>
      </CardContent>
      {estimate && !notAvailable && (
        <CardFooter className="flex flex-col items-start space-y-2 border-t pt-4">
            <div className="flex justify-between w-full text-muted-foreground">
                <span>{formatINR(room.basePrice)} x {nights} night{nights > 1 ? 's' : ''} x {roomCount} room{roomCount > 1 ? 's' : ''}</span>
                <span>{formatINR(estimate.roomCharges)}</span>
            </div>
            {estimate.serviceChargeAmount > 0 && (
              <div className="flex justify-between w-full text-muted-foreground">
                <span>Service charge ({pricing.serviceChargeRate}%)</span>
                <span>{formatINR(estimate.serviceChargeAmount)}</span>
              </div>
            )}
            {estimate.taxAmount > 0 && (
              <div className="flex justify-between w-full text-muted-foreground">
                <span>GST ({pricing.taxRate}%)</span>
                <span>{formatINR(estimate.taxAmount)}</span>
              </div>
            )}
            <div className="flex justify-between w-full font-bold text-lg pt-2 border-t mt-2">
                <span>Estimated total</span>
                <span>{formatINR(estimate.total)}</span>
            </div>
            {!estimate.hasExtras && (
              <p className="text-xs text-muted-foreground">+ taxes extra, if applicable. The final bill is settled at the hotel.</p>
            )}
        </CardFooter>
      )}
    </Card>
  );
}
