'use client';

import { useState, useMemo, useEffect } from 'react';
import { format } from 'date-fns';
import { Plus, Pencil, Trash2, Users, AlertTriangle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { admin, useAdminCollection } from '@/lib/admin-api';
import { errorMessage } from '@/lib/api-client';
import { toDate } from '@/lib/utils';
import type { Guest } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { usePagination } from '@/hooks/use-pagination';
import { TablePagination } from '@/components/admin/table-pagination';

const GuestSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  // Legacy guests may have short / odd phone numbers, so only require something non-empty.
  phone: z.string().trim().min(5, 'Enter a valid phone number.'),
  email: z.string().trim().email('Enter a valid email.').optional().or(z.literal('')),
  idType: z.string().optional(),
  idNumber: z.string().optional(),
  address: z.string().optional(),
  nationality: z.string().optional(),
  notes: z.string().optional(),
});
type GuestFormData = z.infer<typeof GuestSchema>;

type GuestWithId = Guest & { id: string };

function GuestFormDialog({
  open,
  onOpenChange,
  existing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  existing?: GuestWithId | null;
}) {
  const { toast } = useToast();

  const form = useForm<GuestFormData>({
    resolver: zodResolver(GuestSchema),
  });

  // Re-populate every time the dialog opens (add or edit)
  useEffect(() => {
    if (!open) return;
    form.reset({
      name: existing?.name ?? '',
      phone: existing?.phone ?? '',
      email: existing?.email ?? '',
      idType: existing?.idType ?? '',
      idNumber: existing?.idNumber ?? '',
      address: existing?.address ?? '',
      nationality: existing?.nationality ?? '',
      notes: existing?.notes ?? '',
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing]);

  const handleOpenChange = (v: boolean) => {
    if (!v) form.reset();
    onOpenChange(v);
  };

  const onSubmit = async (data: GuestFormData) => {
    try {
      const email = data.email?.trim() || undefined;
      if (existing) {
        await admin.update('guests', existing.id, { ...data, email });
        toast({ title: 'Guest Updated', description: `${data.name}'s profile has been updated.` });
      } else {
        await admin.create('guests', {
          ...data,
          email,
          totalStays: 0,
          source: 'walkin',
        });
        toast({ title: 'Guest Added', description: `${data.name} has been added to the directory.` });
      }
      form.reset();
      onOpenChange(false);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Failed to save guest.') });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit Guest' : 'Add New Guest'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Full Name</FormLabel>
                    <FormControl><Input placeholder="Guest's full name" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl><Input placeholder="Phone number" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email (optional)</FormLabel>
                    <FormControl><Input type="email" placeholder="Email address" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="idType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ID Type</FormLabel>
                    <FormControl><Input placeholder="e.g., Aadhaar, Passport" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="idNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ID Number</FormLabel>
                    <FormControl><Input placeholder="ID number" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="nationality"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nationality</FormLabel>
                    <FormControl><Input placeholder="e.g., Indian" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Address</FormLabel>
                    <FormControl><Input placeholder="Home address" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Internal Notes</FormLabel>
                    <FormControl><Textarea placeholder="Any notes about this guest..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="secondary">Cancel</Button></DialogClose>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : existing ? 'Save Changes' : 'Add Guest'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function GuestsPage() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestWithId | null>(null);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'website' | 'walkin'>('all');

  const { data: guests, isLoading, error, refresh } = useAdminCollection<Guest>('guests', { sort: 'createdAt', dir: 'desc' });

  const filteredGuests = useMemo(() => {
    let result = (guests ?? []) as GuestWithId[];
    if (sourceFilter !== 'all') result = result.filter(g => g.source === sourceFilter);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(g =>
        (g.name ?? '').toLowerCase().includes(q) ||
        (g.email ?? '').toLowerCase().includes(q) ||
        (g.phone ?? '').includes(q)
      );
    }
    return result;
  }, [guests, sourceFilter, search]);

  const { page, setPage, pageSize, setPageSize, paginatedItems: pageGuests, totalItems, totalPages, showPagination } = usePagination(filteredGuests, 25, `${search}|${sourceFilter}`);

  const handleEdit = (guest: GuestWithId) => {
    setEditingGuest(guest);
    setDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingGuest(null);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await admin.remove('guests', id);
      toast({ title: 'Guest Removed', description: `${name} has been removed from the directory.` });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not remove guest', description: errorMessage(err, 'Failed to remove guest.') });
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Guests</h1>
        <Button onClick={handleAdd}>
          <Plus className="mr-2 h-4 w-4" /> Add Guest
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Could not load guests</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error.message || 'Something went wrong.'}</span>
            <Button variant="outline" size="sm" onClick={() => void refresh()}>Retry</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Guest Directory</CardTitle>
          <CardDescription>All registered guests — walk-in and website bookings.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filter bar */}
          <div className="flex flex-wrap gap-2 mb-4">
            <Input
              placeholder="Search name, email, phone..."
              aria-label="Search guests"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-8 w-64"
            />
            <Select value={sourceFilter} onValueChange={v => { setSourceFilter(v as 'all' | 'website' | 'walkin'); setPage(1); }}>
              <SelectTrigger className="h-8 w-36" aria-label="Filter by source">
                <SelectValue placeholder="Source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                <SelectItem value="website">Website</SelectItem>
                <SelectItem value="walkin">Walk-in</SelectItem>
              </SelectContent>
            </Select>
            {(search || sourceFilter !== 'all') && (
              <Button size="sm" variant="ghost" className="h-8" onClick={() => { setSearch(''); setSourceFilter('all'); }}>
                Clear filters
              </Button>
            )}
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead className="hidden lg:table-cell">Nationality</TableHead>
                <TableHead className="text-center">Stays</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="hidden md:table-cell">Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && [...Array(5)].map((_, i) => (
                <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
              ))}

              {!isLoading && !error && filteredGuests.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    {guests?.length ? 'No guests match the current filters.' : 'No guests yet. Add your first guest.'}
                  </TableCell>
                </TableRow>
              )}

              {pageGuests.map(g => {
                return (
                  <TableRow key={g.id}>
                    <TableCell>
                      <div className="font-medium">{g.name}</div>
                      <div className="text-xs text-muted-foreground">{g.email || 'No email'}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{g.phone}</TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">{g.nationality || '—'}</TableCell>
                    <TableCell className="text-center text-sm font-semibold">{g.totalStays}</TableCell>
                    <TableCell>
                      <Badge variant={g.source === 'website' ? 'default' : 'secondary'} className="capitalize">
                        {g.source}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">
                      {toDate(g.createdAt) ? format(toDate(g.createdAt)!, 'dd MMM yyyy') : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="sm" variant="ghost" onClick={() => handleEdit(g)} aria-label={`Edit ${g.name}`} title="Edit guest">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10" aria-label={`Remove ${g.name}`} title="Remove guest">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove Guest?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently remove {g.name} from the guest directory. Guests who are linked to
                                bookings or bills cannot be removed — in that case you will see a message and nothing is deleted.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(g.id, g.name)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Remove
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {showPagination && (
            <TablePagination
              page={page}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </CardContent>
      </Card>

      <GuestFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        existing={editingGuest}
      />
    </div>
  );
}
