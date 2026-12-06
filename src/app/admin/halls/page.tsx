'use client';

import { useState } from 'react';
import { Pencil, PartyPopper, Plus, Trash2, Users } from 'lucide-react';

import { admin, useAdminCollection } from '@/lib/admin-api';
import { errorMessage } from '@/lib/api-client';
import type { Hall } from '@/lib/types';
import { LoadErrorAlert } from '@/components/admin/load-error-alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';

type HallRow = Hall & { id: string };

const blank = { name: '', description: '', capacity: '', floatingCapacity: '', features: '', photoUrl: '', sortOrder: '0', isActive: true };

function HallDialog({ existing, open, onOpenChange }: { existing: HallRow | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(blank);
  const [loadedFor, setLoadedFor] = useState<string | null>('');

  // Fill the form each time the dialog opens for a different hall (or for a new one).
  const key = open ? (existing?.id ?? 'new') : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (key) {
      setF(existing ? {
        name: existing.name, description: existing.description, capacity: String(existing.capacity || ''),
        floatingCapacity: String(existing.floatingCapacity || ''), features: existing.features.join(', '),
        photoUrl: existing.photoUrl, sortOrder: String(existing.sortOrder), isActive: existing.isActive,
      } : blank);
    }
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const data = {
      name: f.name.trim(),
      description: f.description.trim(),
      capacity: Number(f.capacity) || 0,
      floatingCapacity: Number(f.floatingCapacity) || 0,
      features: f.features.split(',').map((x) => x.trim()).filter(Boolean),
      photoUrl: f.photoUrl.trim(),
      sortOrder: Number(f.sortOrder) || 0,
      isActive: f.isActive,
    };
    try {
      if (existing) await admin.update('halls', existing.id, data);
      else await admin.create('halls', data);
      toast({ title: existing ? 'Hall updated' : 'Hall added' });
      onOpenChange(false);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not save the hall', description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit hall' : 'Add a hall'}</DialogTitle>
          <DialogDescription>Shown on the public Events page. Hidden halls stay out of the website.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="h-name">Name</Label><Input id="h-name" required minLength={2} value={f.name} onChange={set('name')} placeholder="e.g. The Grand Hall" /></div>
          <div className="space-y-2"><Label htmlFor="h-desc">Description</Label><Textarea id="h-desc" rows={3} value={f.description} onChange={set('description')} placeholder="What the hall is like and what it suits." /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label htmlFor="h-cap">Seated capacity</Label><Input id="h-cap" type="number" min={0} value={f.capacity} onChange={set('capacity')} /></div>
            <div className="space-y-2"><Label htmlFor="h-float">Standing capacity</Label><Input id="h-float" type="number" min={0} value={f.floatingCapacity} onChange={set('floatingCapacity')} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="h-feat">Features</Label><Input id="h-feat" value={f.features} onChange={set('features')} placeholder="Air conditioned, Stage, Parking, Bridal room" /><p className="text-xs text-muted-foreground">Separate with commas.</p></div>
          <div className="space-y-2"><Label htmlFor="h-photo">Photo URL</Label><Input id="h-photo" type="url" value={f.photoUrl} onChange={set('photoUrl')} placeholder="https://..." /></div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2"><Label htmlFor="h-order">Display order</Label><Input id="h-order" type="number" value={f.sortOrder} onChange={set('sortOrder')} /></div>
            <div className="flex items-center gap-3 pb-2"><Switch id="h-active" checked={f.isActive} onCheckedChange={(v) => setF((p) => ({ ...p, isActive: v }))} /><Label htmlFor="h-active">Show on website</Label></div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save hall'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function HallsPage() {
  const { toast } = useToast();
  const { data: halls, isLoading, error, refresh } = useAdminCollection<HallRow>('halls', { sort: 'sortOrder', dir: 'asc' });
  const [editing, setEditing] = useState<HallRow | null>(null);
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<HallRow | null>(null);

  const remove = async () => {
    if (!removing) return;
    try {
      await admin.remove('halls', removing.id);
      toast({ title: 'Hall deleted' });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not delete the hall', description: errorMessage(err) });
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Halls and events</h1>
          <p className="text-muted-foreground">The halls shown on the website&apos;s Events page. Event enquiries arrive in Enquiries.</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="mr-2 h-4 w-4" />Add hall</Button>
      </div>

      {error && <LoadErrorAlert error={error} what="halls" onRetry={() => refresh()} />}

      <div className="grid gap-4 md:grid-cols-2">
        {isLoading && !halls && <Skeleton className="h-40 w-full" />}
        {halls?.length === 0 && (
          <Card className="md:col-span-2">
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <PartyPopper className="h-10 w-10 text-primary" aria-hidden="true" />
              <p className="font-semibold">No halls yet</p>
              <p className="max-w-md text-sm text-muted-foreground">Add your halls with their capacity and a photo. Until then, the Events page still takes enquiries.</p>
            </CardContent>
          </Card>
        )}
        {halls?.map((h) => (
          <Card key={h.id}>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">{h.name}{!h.isActive && <Badge variant="secondary">Hidden</Badge>}</CardTitle>
                <CardDescription className="mt-1 flex items-center gap-2"><Users className="h-4 w-4" aria-hidden="true" />{h.capacity ? `${h.capacity} seated` : 'Capacity not set'}{h.floatingCapacity ? ` · ${h.floatingCapacity} standing` : ''}</CardDescription>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={`Edit ${h.name}`} onClick={() => { setEditing(h); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${h.name}`} onClick={() => setRemoving(h)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {h.description && <p className="text-muted-foreground">{h.description}</p>}
              {h.features.length > 0 && <p className="text-muted-foreground">{h.features.join(' · ')}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <HallDialog existing={editing} open={open} onOpenChange={setOpen} />

      <AlertDialog open={!!removing} onOpenChange={(v) => !v && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>It disappears from the website. To hide it for now instead, edit it and turn off &quot;Show on website&quot;.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Delete hall</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
