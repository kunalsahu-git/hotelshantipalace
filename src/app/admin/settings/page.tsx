'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Save, Globe } from 'lucide-react';

import { admin, useAdminDoc } from '@/lib/admin-api';
import { ApiError, errorMessage } from '@/lib/api-client';
import type { HotelSetting } from '@/lib/types';
import { LoadErrorAlert } from '@/components/admin/load-error-alert';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription,
} from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';

const SettingsSchema = z.object({
  hotelName: z.string().min(2, 'Hotel name is required.'),
  address: z.string().min(5, 'Address is required.'),
  phone: z.string().min(10, 'Phone is required.'),
  email: z.string().email('Enter a valid email.'),
  taxRate: z.coerce
    .number({ invalid_type_error: 'Enter a number between 0 and 100.' })
    .min(0, 'Tax rate cannot be negative.')
    .max(100, 'Tax rate cannot be more than 100%.'),
  serviceChargeRate: z.coerce
    .number({ invalid_type_error: 'Enter a number between 0 and 100.' })
    .min(0, 'Service charge cannot be negative.')
    .max(100, 'Service charge cannot be more than 100%.'),
  checkInTime: z.string().min(1, 'Check-in time is required.'),
  checkOutTime: z.string().min(1, 'Check-out time is required.'),
});
type SettingsFormData = z.infer<typeof SettingsSchema>;

const SETTINGS_DOC_ID = 'main';

// Defaults mirror the database defaults (check-in 14:00, check-out 12:00) and the billing fallback tax rate.
const DEFAULT_CHECK_IN = '14:00';
const DEFAULT_CHECK_OUT = '12:00';
const DEFAULT_TAX_RATE = 12;

export default function SettingsPage() {
  const { toast } = useToast();
  // The form is edited locally, so don't let background polling reset it mid-edit.
  const { data: settings, isLoading, error: loadError, refresh } = useAdminDoc<HotelSetting>('settings', SETTINGS_DOC_ID, 0);

  const form = useForm<SettingsFormData>({
    resolver: zodResolver(SettingsSchema),
    defaultValues: {
      hotelName: 'Hotel Shanti Palace',
      address: '',
      phone: '',
      email: '',
      taxRate: DEFAULT_TAX_RATE,
      serviceChargeRate: 0,
      checkInTime: DEFAULT_CHECK_IN,
      checkOutTime: DEFAULT_CHECK_OUT,
    },
  });

  // Populate form when data loads
  useEffect(() => {
    if (settings) {
      form.reset({
        hotelName: settings.hotelName ?? 'Hotel Shanti Palace',
        address: settings.address ?? '',
        phone: settings.phone ?? '',
        email: settings.email ?? '',
        taxRate: settings.taxRate ?? DEFAULT_TAX_RATE,
        serviceChargeRate: settings.serviceChargeRate ?? 0,
        checkInTime: settings.checkInTime ?? DEFAULT_CHECK_IN,
        checkOutTime: settings.checkOutTime ?? DEFAULT_CHECK_OUT,
      });
    }
  }, [settings, form]);

  const onSubmit = async (data: SettingsFormData) => {
    try {
      await admin.update('settings', SETTINGS_DOC_ID, data);
      toast({ title: 'Settings Saved', description: 'Hotel configuration has been updated.' });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not save settings', description: errorMessage(err, 'Failed to save settings.') });
    }
  };

  // A missing settings row just means nothing has been saved yet: show the defaults instead of an error.
  const realError = loadError && !(loadError instanceof ApiError && loadError.status === 404) ? loadError : null;

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (realError) {
    return (
      <div className="p-6 space-y-4 max-w-2xl">
        <h1 className="text-3xl font-bold">Settings</h1>
        <LoadErrorAlert error={realError} onRetry={() => refresh()} what="settings" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage hotel configuration and defaults.</p>
      </div>

      <Alert>
        <Globe className="h-4 w-4" />
        <AlertTitle>Shown on the public website</AlertTitle>
        <AlertDescription>
          The hotel address, phone number, email and the check-in / check-out times below are displayed to your guests on the public
          website (contact page, footer and booking pages). Double-check them before saving.
        </AlertDescription>
      </Alert>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Hotel Info */}
          <Card>
            <CardHeader>
              <CardTitle>Hotel Information</CardTitle>
              <CardDescription>Name and contact details. The address, phone and email are shown on the public website and on bills.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="hotelName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hotel Name</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl><Input placeholder="Full hotel address" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl><Input placeholder="Contact number" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl><Input type="email" placeholder="hotel@example.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Billing */}
          <Card>
            <CardHeader>
              <CardTitle>Billing & Charges</CardTitle>
              <CardDescription>Default tax and service charges applied to bills.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="taxRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>GST / Tax Rate (%)</FormLabel>
                      <FormControl><Input type="number" min={0} max={100} step={0.5} {...field} /></FormControl>
                      <FormDescription>e.g., 12 for 12%</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="serviceChargeRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Service Charge (%)</FormLabel>
                      <FormControl><Input type="number" min={0} max={100} step={0.5} {...field} /></FormControl>
                      <FormDescription>Set to 0 to disable</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Check-in/out Times */}
          <Card>
            <CardHeader>
              <CardTitle>Check-in / Check-out</CardTitle>
              <CardDescription>Standard times shown to guests on the public website.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="checkInTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Check-in Time</FormLabel>
                      <FormControl><Input type="time" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="checkOutTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Check-out Time</FormLabel>
                      <FormControl><Input type="time" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Button type="submit" disabled={form.formState.isSubmitting} size="lg">
            <Save className="mr-2 h-4 w-4" />
            {form.formState.isSubmitting ? 'Saving...' : 'Save Settings'}
          </Button>
        </form>
      </Form>
    </div>
  );
}
