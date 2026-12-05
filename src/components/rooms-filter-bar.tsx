"use client";

import { useState } from "react";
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
import { MAX_ROOMS_PER_BOOKING, formatDate, minBookableDate } from "@/lib/format";
import type { RoomCategory } from "@/lib/types";

export type RoomFilters = {
  checkIn?: Date;
  checkOut?: Date;
  guests: string;
  rooms: string;
  roomType: string;
};

interface RoomsFilterBarProps {
  categories: RoomCategory[];
  onSearch: (filters: RoomFilters) => void;
  initialValues: {
    checkInDate?: Date;
    checkOutDate?: Date;
    guests: string;
    rooms: string;
    roomType: string;
  };
}

const GUEST_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);
const ROOM_OPTIONS = Array.from({ length: MAX_ROOMS_PER_BOOKING }, (_, i) => i + 1);

export function RoomsFilterBar({ categories, onSearch, initialValues }: RoomsFilterBarProps) {
  const [checkInDate, setCheckInDate] = useState<Date | undefined>(initialValues.checkInDate);
  const [checkOutDate, setCheckOutDate] = useState<Date | undefined>(initialValues.checkOutDate);
  const [guests, setGuests] = useState<string>(initialValues.guests);
  const [rooms, setRooms] = useState<string>(initialValues.rooms);
  const [roomType, setRoomType] = useState<string>(initialValues.roomType);

  const minDate = minBookableDate();

  const handleCheckIn = (date?: Date) => {
    setCheckInDate(date);
    // Check-out must stay after check-in: clear it if the new check-in has caught up with it.
    if (date && checkOutDate && checkOutDate <= date) setCheckOutDate(undefined);
  };

  const handleSearchClick = () => {
    onSearch({
      checkIn: checkInDate,
      checkOut: checkInDate && checkOutDate && checkOutDate > checkInDate ? checkOutDate : undefined,
      guests,
      rooms,
      roomType,
    });
  };

  return (
    <Card className="p-4 md:p-6 shadow-lg bg-card">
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
              {ROOM_OPTIONS.map((r) => (
                <SelectItem key={r} value={String(r)}>{r} Room{r > 1 ? "s" : ""}</SelectItem>
              ))}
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
              <SelectItem value="all">All</SelectItem>
              {categories.map(cat => (
                 <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button onClick={handleSearchClick} size="lg" className="w-full h-12 text-base font-bold lg:col-span-1">
          <Search className="mr-2 h-5 w-5" />
          Search
        </Button>
      </div>
    </Card>
  );
}
