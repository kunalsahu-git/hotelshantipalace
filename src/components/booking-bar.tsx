"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays } from "date-fns";
import { Calendar as CalendarIcon, Users, BedDouble, Search, Hotel } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "./ui/card";
import { MAX_ROOMS_PER_BOOKING, minBookableDate, toDay } from "@/lib/format";
import type { RoomCategory } from "@/lib/types";
import { formatDate } from "@/lib/format";

const GUEST_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);
const ROOM_OPTIONS = Array.from({ length: MAX_ROOMS_PER_BOOKING }, (_, i) => i + 1);
const GROUP = "group";

export function BookingBar({ categories }: { categories: RoomCategory[] }) {
  const router = useRouter();
  const [checkInDate, setCheckInDate] = useState<Date | undefined>();
  const [checkOutDate, setCheckOutDate] = useState<Date | undefined>();
  const [guests, setGuests] = useState<string>("2");
  const [rooms, setRooms] = useState<string>("1");
  const [roomType, setRoomType] = useState<string>("any");

  const minDate = minBookableDate();

  const handleCheckIn = (date?: Date) => {
    setCheckInDate(date);
    // Check-out must stay after check-in: clear it if the new check-in has caught up with it.
    if (date && checkOutDate && checkOutDate <= date) setCheckOutDate(undefined);
  };

  const isGroup = rooms === GROUP;

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (isGroup) {
      // More rooms than online booking allows: hand over to the group-booking request form.
      if (checkInDate) params.append("checkin", toDay(checkInDate));
      if (checkOutDate && checkInDate && checkOutDate > checkInDate) params.append("checkout", toDay(checkOutDate));
      params.append("rooms", String(MAX_ROOMS_PER_BOOKING + 1));
      if (roomType !== "any") params.append("roomType", roomType);
      router.push(`/group-booking?${params.toString()}`);
      return;
    }
    if (checkInDate) params.append("checkin", toDay(checkInDate));
    if (checkOutDate && checkInDate && checkOutDate > checkInDate) params.append("checkout", toDay(checkOutDate));
    params.append("guests", guests);
    params.append("rooms", rooms);
    if (roomType !== "any") params.append("roomType", roomType);

    router.push(`/rooms?${params.toString()}`);
  };

  return (
    <Card className="p-4 md:p-6 shadow-2xl bg-card">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
        <div className="space-y-2">
          <label htmlFor="check-in" className="text-sm font-medium text-muted-foreground">Check-in Date</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="check-in"
                variant={"outline"}
                className={cn(
                  "w-full justify-start text-left font-normal h-12 text-base",
                  !checkInDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {checkInDate ? formatDate(checkInDate) : <span>Pick a date</span>}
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
          <label htmlFor="check-out" className="text-sm font-medium text-muted-foreground">Check-out Date</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="check-out"
                variant={"outline"}
                className={cn(
                  "w-full justify-start text-left font-normal h-12 text-base",
                  !checkOutDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {checkOutDate ? formatDate(checkOutDate) : <span>Pick a date</span>}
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

        <div className="space-y-2">
          <label htmlFor="guests" className="text-sm font-medium text-muted-foreground">Guests</label>
          <Select value={guests} onValueChange={setGuests}>
            <SelectTrigger id="guests" className="h-12 text-base">
              <Users className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Select guests" />
            </SelectTrigger>
            <SelectContent>
              {GUEST_OPTIONS.map((g) => (
                <SelectItem key={g} value={String(g)}>{g} Guest{g > 1 ? "s" : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label htmlFor="rooms" className="text-sm font-medium text-muted-foreground">Rooms</label>
          <Select value={rooms} onValueChange={setRooms}>
            <SelectTrigger id="rooms" className="h-12 text-base">
              <Hotel className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Rooms" />
            </SelectTrigger>
            <SelectContent>
              {ROOM_OPTIONS.map(r => (
                <SelectItem key={r} value={String(r)}>{r} Room{r > 1 ? 's' : ''}</SelectItem>
              ))}
              <SelectItem value={GROUP}>{MAX_ROOMS_PER_BOOKING + 1}+ rooms (group)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label htmlFor="room-type" className="text-sm font-medium text-muted-foreground">Room Type</label>
          <Select value={roomType} onValueChange={setRoomType}>
            <SelectTrigger id="room-type" className="h-12 text-base">
              <BedDouble className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Select room type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              {categories.map(cat => (
                 <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button onClick={handleSearch} size="lg" className="w-full h-12 px-3 text-base font-bold lg:col-span-1">
          <Search className="mr-2 h-5 w-5" />
          {isGroup ? "Get Group Rate" : "Check Availability"}
        </Button>
      </div>
      {isGroup && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Booking {MAX_ROOMS_PER_BOOKING + 1} or more rooms? Send us your dates and we&apos;ll arrange them together and call you with a group rate.
        </p>
      )}
    </Card>
  );
}
