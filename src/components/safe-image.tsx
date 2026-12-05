'use client';

import { useEffect, useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { ImageOff } from 'lucide-react';

// Hosts allowed by next.config.js `images.remotePatterns`; anything else is served as-is instead of throwing.
const OPTIMIZED_HOSTS = new Set(['placehold.co', 'images.unsplash.com', 'picsum.photos', 'res.cloudinary.com']);

type Usable = 'optimized' | 'raw' | 'none';

function classify(src?: string | null): Usable {
  const value = (src ?? '').trim();
  if (!value) return 'none';
  if (value.startsWith('/') && !value.startsWith('//')) return 'optimized';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'none';
    return url.protocol === 'https:' && OPTIMIZED_HOSTS.has(url.hostname) ? 'optimized' : 'raw';
  } catch {
    return 'none';
  }
}

/**
 * next/image that never crashes the page: an empty/invalid src or a failed load shows a neutral
 * placeholder, and photos from hosts we have not allow-listed are served unoptimized.
 * Use with `fill` inside a `relative` parent.
 */
export function SafeImage({ src, alt, ...props }: Omit<ImageProps, 'src'> & { src?: string | null }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const kind = classify(src);
  if (kind === 'none' || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground"
      >
        <ImageOff className="h-8 w-8 opacity-50" aria-hidden="true" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line jsx-a11y/alt-text
    <Image {...props} src={src!.trim()} alt={alt} unoptimized={kind === 'raw' ? true : props.unoptimized} onError={() => setFailed(true)} />
  );
}
