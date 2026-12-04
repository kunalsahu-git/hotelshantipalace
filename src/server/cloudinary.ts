import 'server-only';
import { createHash } from 'node:crypto';

export type SignedUpload = {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
  publicId: string;
};

function config() {
  // Trim: copy-pasting from the Cloudinary dashboard often adds whitespace.
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (!apiSecret || !apiKey || !cloudName) return null;
  return { apiSecret, apiKey, cloudName };
}

export const guestFolder = (guestId: string) => `hotel-shanti/guests/${guestId}`;

/** Signs a Cloudinary upload for one ID photo. Returns null if Cloudinary isn't configured. */
export function signIdUpload(guestId: string, side: 'front' | 'back', guestIndex: number): SignedUpload | null {
  const cfg = config();
  if (!cfg) return null;

  const timestamp = Math.round(Date.now() / 1000);
  const folder = guestFolder(guestId);
  // Primary guest uses id-front/id-back; additional guests use guest-N-id-front/back.
  const publicId = guestIndex === 0 ? `id-${side}` : `guest-${guestIndex}-id-${side}`;

  // Signature: params sorted alphabetically, secret appended without a separator.
  const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = createHash('sha256').update(toSign).digest('hex');

  return { signature, timestamp, apiKey: cfg.apiKey, cloudName: cfg.cloudName, folder, publicId };
}

/** True only for images that live in this hotel's Cloudinary account, in this guest's folder. */
export function isGuestImageUrl(url: string, guestId: string): boolean {
  const cfg = config();
  if (!cfg) return false;
  try {
    const u = new URL(url);
    return (
      u.protocol === 'https:' &&
      u.hostname === 'res.cloudinary.com' &&
      u.pathname.startsWith(`/${cfg.cloudName}/`) &&
      u.pathname.includes(`/${guestFolder(guestId)}/`)
    );
  } catch {
    return false;
  }
}
