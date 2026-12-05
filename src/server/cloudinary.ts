import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

export type SignedUpload = {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
  publicId: string;
  /**
   * Extra form fields that are part of the signature. The uploader MUST send each of these
   * (as-is) along with file/api_key/timestamp/signature/folder/public_id, or Cloudinary will
   * reject the upload with "Invalid Signature".
   */
  uploadParams: { allowed_formats: string; overwrite: string };
};

export const ALLOWED_IMAGE_FORMATS = 'jpg,jpeg,png,webp,heic';

/** Guest ids are UUIDs (or migrated Firestore ids): letters, digits, `_` and `-` only. */
export const GUEST_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
  // A random suffix makes every upload a new asset, so a signature can never be used to
  // overwrite a photo that was uploaded earlier.
  const base = guestIndex === 0 ? `id-${side}` : `guest-${guestIndex}-id-${side}`;
  const publicId = `${base}-${randomBytes(6).toString('hex')}`;
  const uploadParams = { allowed_formats: ALLOWED_IMAGE_FORMATS, overwrite: 'false' };

  // Signature: params sorted alphabetically, secret appended without a separator.
  const toSign =
    `allowed_formats=${uploadParams.allowed_formats}&folder=${folder}&overwrite=${uploadParams.overwrite}` +
    `&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = createHash('sha256').update(toSign).digest('hex');

  return { signature, timestamp, apiKey: cfg.apiKey, cloudName: cfg.cloudName, folder, publicId, uploadParams };
}

/** True only for images that live in this hotel's Cloudinary account, in this guest's folder. */
export function isGuestImageUrl(url: string, guestId: string): boolean {
  const cfg = config();
  if (!cfg || !GUEST_ID_PATTERN.test(guestId)) return false;
  const pattern = new RegExp(
    `^https://res\\.cloudinary\\.com/${escapeRegex(cfg.cloudName)}/image/upload/(v\\d+/)?` +
      `${escapeRegex(guestFolder(guestId))}/[^/?#\\s]+$`
  );
  return pattern.test(url);
}
