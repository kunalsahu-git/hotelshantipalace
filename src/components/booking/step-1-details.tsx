'use client';

import { useFormContext } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { BookingFormData } from '@/lib/schemas';
import { ArrowRight, BedDouble } from 'lucide-react';
import type { RoomCategory } from '@/lib/types';
import { MAX_ROOMS_PER_BOOKING, capacityFor } from '@/lib/format';

export function Step1Details({ nextStep, allRooms }: { nextStep: () => void; allRooms: RoomCategory[] }) {
  const form = useFormContext<BookingFormData>();

  // Offer only party sizes the biggest room type could hold with the chosen number of rooms.
  const numberOfRooms = Number(form.watch('numberOfRooms')) || 1;
  const largestRoom = Math.max(1, ...allRooms.map((r) => r.maxOccupancy));
  const maxGuests = Math.min(30, capacityFor(largestRoom, numberOfRooms));
  const guestOptions = Array.from({ length: maxGuests }, (_, i) => i + 1);
  const currentGuests = Math.min(Math.max(1, Number(form.watch('numberOfGuests')) || 1), maxGuests);

  return (
    <form onSubmit={(e) => { e.preventDefault(); nextStep(); }} className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Your Details</h2>
        <p className="text-muted-foreground">Please provide your contact information.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FormField
          control={form.control}
          name="guestName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full Name</FormLabel>
              <FormControl>
                <Input autoComplete="name" maxLength={100} placeholder="e.g. Anjali Sharma" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="guestPhone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone Number</FormLabel>
              <FormControl>
                <Input type="tel" autoComplete="tel" maxLength={20} placeholder="e.g. +91 98765 43210" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
         <FormField
          control={form.control}
          name="guestEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email Address</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" maxLength={200} placeholder="e.g. anjali.sharma@example.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="numberOfGuests"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Number of Guests</FormLabel>
              <Select onValueChange={(value) => field.onChange(parseInt(value, 10))} value={String(currentGuests)}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select number of guests" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {guestOptions.map(g => (
                    <SelectItem key={g} value={String(g)}>{g} Guest{g > 1 ? 's' : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="numberOfRooms"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Number of Rooms</FormLabel>
              <Select
                onValueChange={(value) => {
                  const rooms = parseInt(value, 10);
                  field.onChange(rooms);
                  // Keep the party size within what this many rooms can hold.
                  const cap = Math.min(30, capacityFor(largestRoom, rooms));
                  if ((Number(form.getValues('numberOfGuests')) || 1) > cap) form.setValue('numberOfGuests', cap);
                }}
                value={String(field.value ?? 1)}
              >
                <FormControl>
                  <SelectTrigger>
                    <BedDouble className="mr-2 h-4 w-4 text-muted-foreground" />
                    <SelectValue placeholder="Select rooms" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {Array.from({ length: MAX_ROOMS_PER_BOOKING }, (_, i) => i + 1).map(r => (
                    <SelectItem key={r} value={String(r)}>{r} Room{r > 1 ? 's' : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
         <div className="md:col-span-2">
            <FormField
            control={form.control}
            name="specialRequests"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Special Requests (Optional)</FormLabel>
                <FormControl>
                    <Textarea
                    placeholder="e.g., Ground floor preferred, anniversary celebration"
                    className="resize-none"
                    maxLength={1000}
                    {...field}
                    />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
        </div>
      </div>
      
      <div className="flex justify-end">
        <Button type="submit" size="lg">
          Next Step <ArrowRight className="ml-2 h-5 w-5" />
        </Button>
      </div>
    </form>
  );
}
