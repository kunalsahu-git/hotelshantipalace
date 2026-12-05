'use client';

import { useState, useEffect, useRef } from 'react';
import QRCode from 'react-qr-code';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  CreditCard, Upload, Loader2, CheckCircle2, ArrowRight, ArrowLeft,
  Smartphone, Monitor, BedDouble, User,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { admin } from '@/lib/admin-api';
import { errorMessage, getJson, postJson } from '@/lib/api-client';
import { useRoomCategories } from '@/hooks/use-room-categories';
import type { Booking, Room, Guest } from '@/lib/types';

async function uploadIdPhoto(file: File, guestId: string, side: 'front' | 'back'): Promise<string> {
  const signRes = await fetch('/api/cloudinary/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ guestId, side }),
  });
  if (!signRes.ok) throw new Error('Failed to get upload signature');
  const { signature, timestamp, apiKey, cloudName, folder, publicId, uploadParams } = await signRes.json();

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', folder);
  formData.append('public_id', publicId);
  // Signed extras (allowed formats, no overwrite) must be sent exactly as signed.
  Object.entries((uploadParams ?? {}) as Record<string, string>).forEach(([k, v]) => formData.append(k, v));

  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!uploadRes.ok) {
    const err = await uploadRes.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Upload failed');
  }
  const data = await uploadRes.json();
  return data.secure_url as string;
}

type BookingWithId = Booking & { id: string };
type RoomWithId = Room & { id: string };
type GuestWithId = Guest & { id: string };
type CheckInStep = 'details' | 'id-upload' | 'room-select' | 'payment';

interface GuestFormData {
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  numberOfGuests: number;
  specialRequests: string;
}

interface CheckInWizardProps {
  booking: BookingWithId;
  availableRooms: RoomWithId[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (booking: BookingWithId, room: RoomWithId, paymentType: 'advance' | 'paylater', advanceAmount?: number) => void;
  isLoading: boolean;
}

// ─── Step 1: Guest Details ──────────────────────────────────────────────────────

function GuestDetailsStep({
  booking,
  onNext,
  saving,
  maxGuests,
}: {
  booking: BookingWithId;
  onNext: (data: GuestFormData) => void;
  saving: boolean;
  /** Category max occupancy × rooms, when known. */
  maxGuests?: number;
}) {
  const [name, setName] = useState(booking.guestName ?? '');
  const [phone, setPhone] = useState(booking.guestPhone ?? '');
  const [email, setEmail] = useState(booking.guestEmail ?? '');
  const [guests, setGuests] = useState(booking.numberOfGuests);
  const guestsInvalid = !Number.isInteger(guests) || guests < 1 || (!!maxGuests && guests > maxGuests);
  const [specialRequests, setSpecialRequests] = useState(booking.specialRequests || '');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="ci-name">Guest Name</Label>
          <Input id="ci-name" value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="ci-phone">Phone</Label>
          <Input id="ci-phone" value={phone} onChange={e => setPhone(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="ci-email">Email (optional)</Label>
          <Input id="ci-email" value={email} onChange={e => setEmail(e.target.value)} type="email" />
        </div>
        <div>
          <Label htmlFor="ci-guests">Number of Guests</Label>
          <Input
            id="ci-guests"
            type="number"
            min={1}
            max={maxGuests || undefined}
            step={1}
            value={guests}
            onChange={e => setGuests(parseInt(e.target.value) || 0)}
          />
          {guestsInvalid && (
            <p className="text-xs text-destructive mt-1">
              {maxGuests ? `Enter a whole number between 1 and ${maxGuests}.` : 'Enter a whole number of at least 1.'}
            </p>
          )}
        </div>
      </div>

      <div>
        <Label>Special Requests</Label>
        <Textarea
          value={specialRequests}
          onChange={e => setSpecialRequests(e.target.value)}
          placeholder="Any special requests..."
          rows={2}
        />
      </div>

      <div className="bg-muted/50 rounded-lg p-3 space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Check-in:</span>
          <span className="font-medium">{booking.checkIn}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Check-out:</span>
          <span className="font-medium">{booking.checkOut}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Category:</span>
          <span className="font-medium">{booking.categoryName}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Nights:</span>
          <span className="font-medium">{booking.numberOfNights}</span>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={() => onNext({ guestName: name, guestPhone: phone, guestEmail: email, numberOfGuests: guests, specialRequests })}
          disabled={!name.trim() || !phone.trim() || guestsInvalid || saving}
        >
          {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : <>Continue to ID Upload <ArrowRight className="ml-2 h-4 w-4" /></>}
        </Button>
      </div>
    </div>
  );
}

// ─── Step 2: ID Upload ──────────────────────────────────────────────────────────

function IdUploadStep({
  bookingId,
  guestId,
  guestName,
  guestPhone,
  guestEmail,
  guest,
  onNext,
  onBack,
  onGuestCreated,
}: {
  bookingId: string;
  guestId: string | undefined;
  guestName: string;
  guestPhone: string;
  guestEmail: string | undefined;
  guest: GuestWithId | null;
  onNext: () => void;
  onBack: () => void;
  onGuestCreated: (guestId: string) => void;
}) {
  const { toast } = useToast();

  const [uploadMode, setUploadMode] = useState<'local' | 'qr' | null>(null);
  // Older records stored 'aadhar'; the validator value is 'aadhaar'.
  const [idType, setIdType] = useState(guest?.idType === 'aadhar' ? 'aadhaar' : guest?.idType || '');
  const [idNumber, setIdNumber] = useState(guest?.idNumber || '');
  const [idFrontFile, setIdFrontFile] = useState<File | null>(null);
  const [idBackFile, setIdBackFile] = useState<File | null>(null);
  const [idFrontPreview, setIdFrontPreview] = useState<string | null>(guest?.idFrontUrl || null);
  const [idBackPreview, setIdBackPreview] = useState<string | null>(guest?.idBackUrl || null);
  const [uploading, setUploading] = useState(false);
  // idUploaded is true only when the ID is actually saved
  const [idUploaded, setIdUploaded] = useState(!!guest?.idFrontUrl);
  const [currentGuestId, setCurrentGuestId] = useState<string | undefined>(guestId);
  const [pollCount, setPollCount] = useState(0);

  const qrUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/checkin-upload/${bookingId}`
    : `/checkin-upload/${bookingId}`;

  // Sync when parent passes an updated guest (e.g. via onRefresh)
  useEffect(() => {
    if (guest?.idFrontUrl) {
      setIdUploaded(true);
      setIdFrontPreview(guest.idFrontUrl);
      setIdBackPreview(guest.idBackUrl || null);
    }
  }, [guest]);

  // Keep currentGuestId in sync if parent resolves it
  useEffect(() => {
    if (guestId) setCurrentGuestId(guestId);
  }, [guestId]);

  // QR mode: poll for upload with max 100 retries (~5 min)
  useEffect(() => {
    if (uploadMode !== 'qr' || idUploaded || pollCount >= 100) return;

    const interval = setInterval(async () => {
      setPollCount(c => c + 1);

      // If booking has no guestId yet, re-fetch it (the QR page may have created one)
      let resolvedGuestId = currentGuestId;
      if (!resolvedGuestId) {
        try {
          const b = await admin.get<{ guestId?: string }>('bookings', bookingId);
          const gId = b?.guestId;
          if (gId) {
            resolvedGuestId = gId;
            setCurrentGuestId(gId);
            onGuestCreated(gId);
          }
        } catch {}
      }

      if (!resolvedGuestId) return;

      try {
        const data = await admin.get<GuestWithId>('guests', resolvedGuestId);
        if (data) {
          if (data.idFrontUrl) {
            setIdUploaded(true);
            setIdFrontPreview(data.idFrontUrl);
            setIdBackPreview(data.idBackUrl || null);
            toast({ title: 'ID Uploaded', description: 'Guest has submitted their ID proof.' });
          }
        }
      } catch {}
    }, 3000);

    return () => clearInterval(interval);
  }, [uploadMode, idUploaded, pollCount, bookingId, currentGuestId, onGuestCreated, toast]);

  // Create guest if booking has no guestId yet
  const ensureGuest = async (): Promise<string | null> => {
    if (currentGuestId) return currentGuestId;
    try {
      // 1) Reuse the guest profile with the same phone number instead of creating a duplicate.
      let guestIdToLink: string | undefined;
      try {
        const matches = await getJson<{ id: string }[]>(`/api/admin/guests?phone=${encodeURIComponent(guestPhone.trim())}&limit=1`);
        guestIdToLink = matches?.[0]?.id;
      } catch { /* fall through */ }

      // 2) Otherwise let the server create + link the profile for this booking (booking.guestId is read-only here).
      if (!guestIdToLink) {
        try {
          await postJson(`/api/checkin/${encodeURIComponent(bookingId)}/sign`, { side: 'front', guestIndex: 0 });
          const b = await admin.get<{ guestId?: string }>('bookings', bookingId);
          guestIdToLink = b?.guestId;
        } catch { /* fall through */ }
      }

      // 3) Last resort: a standalone guest profile.
      if (!guestIdToLink) {
        const guestRef = await admin.create<{ id: string }>('guests', {
          name: guestName,
          email: guestEmail || undefined,
          phone: guestPhone.trim(),
          totalStays: 0,
          source: 'walkin',
        });
        guestIdToLink = guestRef.id;
      }
      setCurrentGuestId(guestIdToLink);
      onGuestCreated(guestIdToLink);
      return guestIdToLink;
    } catch (err) {
      toast({ variant: 'destructive', title: 'Error', description: errorMessage(err, 'Could not create guest record.') });
      return null;
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, side: 'front' | 'back') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select an image.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ variant: 'destructive', title: 'Error', description: 'Image must be less than 5MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      if (side === 'front') { setIdFrontFile(file); setIdFrontPreview(ev.target?.result as string); }
      else { setIdBackFile(file); setIdBackPreview(ev.target?.result as string); }
    };
    reader.readAsDataURL(file);
  };

  const handleLocalUpload = async () => {
    if (!idType || !idNumber) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please enter ID type and number.' });
      return;
    }
    if (!idFrontFile) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please upload ID front photo.' });
      return;
    }

    setUploading(true);
    try {
      const resolvedGuestId = await ensureGuest();
      if (!resolvedGuestId) return;

      const updates: Record<string, any> = { idType, idNumber, idUploadedAt: new Date().toISOString() };

      updates.idFrontUrl = await uploadIdPhoto(idFrontFile, resolvedGuestId, 'front');

      if (idBackFile) {
        updates.idBackUrl = await uploadIdPhoto(idBackFile, resolvedGuestId, 'back');
      }

      await admin.update('guests', resolvedGuestId, updates);
      setIdUploaded(true);
      toast({ title: 'ID Saved', description: 'Guest ID has been saved.' });
    } catch (err) {
      console.error(err);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to upload. Try again.' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {!uploadMode ? (
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => setUploadMode('local')}
            className="flex flex-col items-center justify-center p-6 border-2 rounded-lg hover:border-primary hover:bg-muted/50 transition-colors"
          >
            <Monitor className="h-10 w-10 mb-2 text-primary" />
            <span className="font-medium">Upload from Device</span>
            <span className="text-xs text-muted-foreground">Manager scans ID</span>
          </button>
          <button
            onClick={() => setUploadMode('qr')}
            className="flex flex-col items-center justify-center p-6 border-2 rounded-lg hover:border-primary hover:bg-muted/50 transition-colors"
          >
            <Smartphone className="h-10 w-10 mb-2 text-primary" />
            <span className="font-medium">Guest Scans QR</span>
            <span className="text-xs text-muted-foreground">Guest uploads on their phone</span>
          </button>
        </div>
      ) : uploadMode === 'local' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setUploadMode(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            {idUploaded && <Badge className="bg-green-500">ID Saved</Badge>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>ID Type</Label>
              <select
                aria-label="ID type"
                value={idType}
                onChange={e => setIdType(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2"
                disabled={idUploaded}
              >
                <option value="">Select</option>
                <option value="aadhaar">Aadhaar Card</option>
                <option value="passport">Passport</option>
                <option value="driving_license">Driving License</option>
                <option value="voter_id">Voter ID</option>
                <option value="pan">PAN Card</option>
              </select>
            </div>
            <div>
              <Label>ID Number</Label>
              <Input aria-label="ID number" value={idNumber} onChange={e => setIdNumber(e.target.value)} disabled={idUploaded} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>ID Front</Label>
              {idFrontPreview ? (
                <div className="relative mt-1">
                  <img src={idFrontPreview} alt="ID Front" className="w-full h-24 object-cover rounded border" />
                  {!idUploaded && (
                    <Button
                      variant="secondary" size="sm" className="absolute bottom-1 right-1"
                      onClick={() => { setIdFrontFile(null); setIdFrontPreview(null); }}
                    >Change</Button>
                  )}
                </div>
              ) : (
                <label className="flex items-center justify-center h-24 border-2 border-dashed rounded cursor-pointer bg-muted/30">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={e => handleFileChange(e, 'front')}
                  />
                  <Upload className="h-5 w-5 text-muted-foreground" />
                </label>
              )}
            </div>
            <div>
              <Label>ID Back (Optional)</Label>
              {idBackPreview ? (
                <div className="relative mt-1">
                  <img src={idBackPreview} alt="ID Back" className="w-full h-24 object-cover rounded border" />
                  {!idUploaded && (
                    <Button
                      variant="secondary" size="sm" className="absolute bottom-1 right-1"
                      onClick={() => { setIdBackFile(null); setIdBackPreview(null); }}
                    >Change</Button>
                  )}
                </div>
              ) : (
                <label className="flex items-center justify-center h-24 border-2 border-dashed rounded cursor-pointer bg-muted/30">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={e => handleFileChange(e, 'back')}
                  />
                  <Upload className="h-5 w-5 text-muted-foreground" />
                </label>
              )}
            </div>
          </div>

          {!idUploaded && (
            <Button onClick={handleLocalUpload} disabled={uploading} className="w-full">
              {uploading
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
                : <><CheckCircle2 className="mr-2 h-4 w-4" /> Save ID Proof</>
              }
            </Button>
          )}
        </div>
      ) : (
        // QR mode
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setUploadMode(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            {idUploaded && <Badge className="bg-green-500">ID Verified</Badge>}
          </div>

          {!idUploaded ? (
            <>
              <div className="text-center space-y-1">
                <p className="font-medium">Guest scans QR code to upload ID</p>
                <p className="text-sm text-muted-foreground">Ask the guest to scan this with their phone camera</p>
              </div>
              <div className="flex justify-center p-4 bg-white rounded-lg">
                <QRCode value={qrUrl} size={200} />
              </div>
              <p className="text-xs text-center text-muted-foreground font-mono break-all">{qrUrl}</p>
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                {pollCount < 100
                  ? <><Loader2 className="h-4 w-4 animate-spin" /> Waiting for guest to upload...</>
                  : <span className="text-destructive">Timed out — ask guest to re-scan or switch to device upload.</span>
                }
              </div>
            </>
          ) : (
            <div className="text-center space-y-4">
              <CheckCircle2 className="h-16 w-16 mx-auto text-green-500" />
              <p className="font-medium text-green-600">ID Successfully Uploaded!</p>
              {idFrontPreview && (
                <img src={idFrontPreview} alt="ID" className="w-48 h-32 object-cover mx-auto rounded border" />
              )}
            </div>
          )}
        </div>
      )}

      {/* Outer nav — always enabled */}
      <div className="flex justify-between pt-2 border-t">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button onClick={onNext} disabled={!idUploaded}>
          Continue to Room <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Step 3: Room Selection ────────────────────────────────────────────────────

function RoomSelectStep({
  booking,
  availableRooms,
  onBack,
  onConfirm,
}: {
  booking: BookingWithId;
  availableRooms: RoomWithId[];
  onBack: () => void;
  onConfirm: (room: RoomWithId) => void;
}) {
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');

  // Only active, 'available' rooms of the booked category; dirty / in-progress ones are listed but locked.
  const matchingRooms = availableRooms
    .filter(r => r.categoryId === booking.categoryId && r.isActive !== false && r.status === 'available')
    .sort((a, b) => {
      const order: Record<string, number> = { inspected: 0, clean: 1, dirty: 2, in_progress: 3 };
      return (order[a.housekeepingStatus] ?? 4) - (order[b.housekeepingStatus] ?? 4);
    });

  const isReady = (r: Room) => r.housekeepingStatus === 'clean' || r.housekeepingStatus === 'inspected';

  const hkBadge = (status: Room['housekeepingStatus']) => {
    switch (status) {
      case 'inspected': return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">Inspected</span>;
      case 'clean': return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-green-100 text-green-700">Clean</span>;
      default: return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-700">Not Ready</span>;
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Select an available <strong>{booking.categoryName}</strong> room:
      </p>

      {matchingRooms.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <BedDouble className="h-12 w-12 mx-auto mb-2 opacity-30" />
          <p>No available rooms in this category</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {matchingRooms.map(room => (
            <button
              key={room.id}
              type="button"
              onClick={() => setSelectedRoomId(room.id)}
              disabled={!isReady(room)}
              title={isReady(room) ? undefined : 'Room is not clean yet — housekeeping must finish first'}
              className={`w-full text-left rounded-lg border p-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                selectedRoomId === room.id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold">Room {room.roomNumber}</p>
                {hkBadge(room.housekeepingStatus)}
              </div>
              <p className="text-xs text-muted-foreground">{room.floor} · {room.categoryName}</p>
            </button>
          ))}
        </div>
      )}

      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button
          onClick={() => {
            const room = matchingRooms.find(r => r.id === selectedRoomId);
            if (room && isReady(room)) onConfirm(room);
          }}
          disabled={!selectedRoomId}
        >
          Continue to Payment <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Step 4: Payment ───────────────────────────────────────────────────────────

function PaymentStep({
  booking,
  room,
  onBack,
  onConfirm,
  isLoading,
}: {
  booking: BookingWithId;
  room: RoomWithId;
  onBack: () => void;
  onConfirm: (paymentType: 'advance' | 'paylater', advanceAmount?: number) => void;
  isLoading: boolean;
}) {
  const totalPrice = booking.totalPrice;
  const [selectedType, setSelectedType] = useState<'advance' | 'paylater' | null>(null);
  const [advanceAmount, setAdvanceAmount] = useState<string>('');
  const inFlight = useRef(false);

  // Allow another attempt once the parent finished (e.g. after an error toast).
  useEffect(() => {
    if (!isLoading) inFlight.current = false;
  }, [isLoading]);

  const advanceAmountNum = Number(advanceAmount) || 0;
  const isAdvanceAmountValid =
    !!advanceAmount && Number.isInteger(advanceAmountNum) && advanceAmountNum > 0 && (!totalPrice || advanceAmountNum <= totalPrice);

  const handleConfirm = () => {
    if (isLoading || inFlight.current) return;
    if (selectedType === 'advance') {
      if (!isAdvanceAmountValid) return;
      inFlight.current = true;
      onConfirm('advance', advanceAmountNum);
    } else if (selectedType === 'paylater') {
      inFlight.current = true;
      onConfirm('paylater');
    }
  };

  return (
    <div className="space-y-4">
      {/* Confirmation summary */}
      <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Guest:</span>
          <span className="font-medium">{booking.guestName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Room:</span>
          <span className="font-medium">Room {room.roomNumber} ({room.categoryName})</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Stay:</span>
          <span className="font-medium">{booking.checkIn} → {booking.checkOut} ({booking.numberOfNights} night{booking.numberOfNights > 1 ? 's' : ''})</span>
        </div>
        {totalPrice != null && (
          <div className="flex justify-between border-t pt-2 mt-1 font-semibold">
            <span>Total</span>
            <span>₹{totalPrice.toLocaleString('en-IN')}</span>
          </div>
        )}
      </div>

      {!selectedType ? (
        <>
          <p className="text-sm text-muted-foreground">How would the guest like to pay?</p>

          <div className="grid gap-3">
            <button
              onClick={() => setSelectedType('advance')}
              className="flex items-center justify-between p-4 border rounded-lg hover:border-primary hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <CreditCard className="h-5 w-5 text-green-600" />
                <div className="text-left">
                  <p className="font-medium">Pay Now</p>
                  <p className="text-xs text-muted-foreground">Collect advance payment at check-in</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setSelectedType('paylater')}
              className="flex items-center justify-between p-4 border rounded-lg hover:border-primary hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-orange-600" />
                <div className="text-left">
                  <p className="font-medium">Pay at Checkout</p>
                  <p className="text-xs text-muted-foreground">Guest pays full amount when checking out</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </>
      ) : selectedType === 'advance' ? (
        <div className="space-y-4">
          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <p className="text-sm text-green-800 font-medium">Pay Now Selected</p>
            <p className="text-xs text-green-600">Enter the advance amount collected from the guest.</p>
          </div>

          <div>
            <Label htmlFor="ci-advance">Advance Amount Collected (₹)</Label>
            <Input
              id="ci-advance"
              type="number"
              min={1}
              step={1}
              max={totalPrice || undefined}
              value={advanceAmount}
              onChange={e => setAdvanceAmount(e.target.value)}
              placeholder="Enter amount"
            />
            {!!advanceAmount && !isAdvanceAmountValid && (
              <p className="text-xs text-destructive mt-1">
                Enter a whole amount{totalPrice ? ` between ₹1 and ₹${totalPrice.toLocaleString('en-IN')}` : ' above ₹0'}.
              </p>
            )}
            {totalPrice && advanceAmountNum < totalPrice && advanceAmountNum > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                Balance to pay at checkout: ₹{(totalPrice - advanceAmountNum).toLocaleString('en-IN')}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setSelectedType(null)} disabled={isLoading}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Back
            </Button>
            <Button onClick={handleConfirm} disabled={!isAdvanceAmountValid || isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirm Check-in <CheckCircle2 className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
            <p className="text-sm text-orange-800 font-medium">Pay at Checkout Selected</p>
            <p className="text-xs text-orange-600">Guest will pay the full amount when checking out.</p>
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setSelectedType(null)} disabled={isLoading}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Back
            </Button>
            <Button onClick={handleConfirm} disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirm Check-in <CheckCircle2 className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {selectedType === null && (
        <div className="flex justify-start">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Main Wizard ───────────────────────────────────────────────────────────────

export function CheckInWizard({
  booking,
  availableRooms,
  open,
  onOpenChange,
  onConfirm,
  isLoading,
}: CheckInWizardProps) {
  const { toast } = useToast();

  const [step, setStep] = useState<CheckInStep>('details');
  const [currentBooking, setCurrentBooking] = useState<BookingWithId>(booking);
  const [currentGuestId, setCurrentGuestId] = useState<string | undefined>(booking.guestId);
  const [guest, setGuest] = useState<GuestWithId | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RoomWithId | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const { categories } = useRoomCategories();
  const category = categories.find(c => c.id === booking.categoryId);
  const maxGuests = category ? category.maxOccupancy * Math.max(1, booking.numberOfRooms ?? 1) : undefined;

  const STEPS: CheckInStep[] = ['details', 'id-upload', 'room-select', 'payment'];

  // Load guest when dialog opens
  useEffect(() => {
    if (!open || !booking.guestId) return;
    admin.get<GuestWithId>('guests', booking.guestId).then(g => { if (g) setGuest(g); }).catch(() => {});
  }, [open, booking.guestId]);

  // Reset when closed
  useEffect(() => {
    if (!open) {
      setStep('details');
      setSelectedRoom(null);
      setCurrentBooking(booking);
      setCurrentGuestId(booking.guestId);
      setGuest(null);
    }
  }, [open, booking]);

  const goNext = () => {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  };

  const goBack = () => {
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
  };

  // Step 1 → save edits before advancing
  const handleStep1Next = async (data: GuestFormData) => {
    if (savingDetails) return;
    // Only send what actually changed; the server rejects edits to anything else.
    const changes: Record<string, unknown> = {};
    if (data.guestName.trim() !== (currentBooking.guestName ?? '')) changes.guestName = data.guestName.trim();
    if (data.guestPhone.trim() !== (currentBooking.guestPhone ?? '')) changes.guestPhone = data.guestPhone.trim();
    const email = data.guestEmail.trim();
    if (email !== (currentBooking.guestEmail ?? '') && email) changes.guestEmail = email;
    if (data.numberOfGuests !== currentBooking.numberOfGuests) changes.numberOfGuests = data.numberOfGuests;
    if (data.specialRequests !== (currentBooking.specialRequests ?? '')) changes.specialRequests = data.specialRequests;

    if (Object.keys(changes).length > 0) {
      setSavingDetails(true);
      try {
        await admin.update('bookings', booking.id, changes);
      } catch (err) {
        // A failed save blocks the wizard — the later steps must use the saved details.
        toast({ variant: 'destructive', title: 'Could not save guest details', description: errorMessage(err, 'Please fix the details and try again.') });
        return;
      } finally {
        setSavingDetails(false);
      }
    }
    setCurrentBooking(b => ({ ...b, ...changes } as BookingWithId));
    goNext();
  };

  const handleRoomSelect = (room: RoomWithId) => {
    setSelectedRoom(room);
    goNext();
  };

  const handlePaymentConfirm = (paymentType: 'advance' | 'paylater', advanceAmount?: number) => {
    if (selectedRoom && !isLoading) onConfirm(currentBooking, selectedRoom, paymentType, advanceAmount);
  };

  const handleGuestCreated = (guestId: string) => {
    setCurrentGuestId(guestId);
    setCurrentBooking(b => ({ ...b, guestId }));
  };

  const handleIdRefresh = () => {
    if (!currentGuestId) return;
    admin.get<GuestWithId>('guests', currentGuestId).then(g => { if (g) setGuest(g); }).catch(() => {});
  };

  const stepIndex = STEPS.indexOf(step);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Check-in: {currentBooking.guestName}</DialogTitle>
          {/* Progress bar */}
          <div className="flex gap-2 mt-2">
            {STEPS.map((s, i) => (
              <div
                key={s}
                className={`h-1 flex-1 rounded transition-colors ${
                  i === stepIndex ? 'bg-primary' : i < stepIndex ? 'bg-primary/50' : 'bg-muted'
                }`}
              />
            ))}
          </div>
        </DialogHeader>

        <div className="py-2">
          {step === 'details' && (
            <GuestDetailsStep
              booking={currentBooking}
              onNext={handleStep1Next}
              saving={savingDetails}
              maxGuests={maxGuests}
            />
          )}

          {step === 'id-upload' && (
            <IdUploadStep
              bookingId={booking.id}
              guestId={currentGuestId}
              guestName={currentBooking.guestName}
              guestPhone={currentBooking.guestPhone}
              guestEmail={currentBooking.guestEmail}
              guest={guest}
              onNext={goNext}
              onBack={goBack}
              onGuestCreated={handleGuestCreated}
            />
          )}

          {step === 'room-select' && (
            <RoomSelectStep
              booking={currentBooking}
              availableRooms={availableRooms}
              onBack={goBack}
              onConfirm={handleRoomSelect}
            />
          )}

          {step === 'payment' && selectedRoom && (
            <PaymentStep
              booking={currentBooking}
              room={selectedRoom}
              onBack={goBack}
              onConfirm={handlePaymentConfirm}
              isLoading={isLoading}
            />
          )}
        </div>

        {isLoading && (
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Processing check-in...
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
