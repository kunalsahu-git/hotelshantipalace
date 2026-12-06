import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * Logo artwork. `default` is for light backgrounds (burgundy tagline), `dark` for dark ones (light gold,
 * white tagline — footer and admin sidebar), `mark` is just the lotus and wave with no tagline.
 */
export function Logo({ className, variant = 'default' }: { className?: string; variant?: 'default' | 'dark' | 'mark' }) {
  const src = variant === 'dark' ? '/logo-footer.svg' : variant === 'mark' ? '/logo-mark.svg' : '/logo-onlight.svg';
  const height = variant === 'mark' ? 120 : 148;
  const width = variant === 'mark' ? 281 : 300;
  return (
    <Image
      src={src}
      alt="Hotel Shanti Palace"
      width={width}
      height={height}
      priority={variant !== 'dark'}
      className={cn(variant === 'default' && !className && 'h-auto w-40', className)}
    />
  );
}

/** Lotus mark with the hotel's name beside it — for the public header. */
export function Brand() {
  return (
    <span className="flex items-center gap-2.5 whitespace-nowrap lg:gap-3">
      <Logo variant="mark" className="h-11 w-auto" />
      <span className="flex flex-col leading-none">
        <span className="font-headline text-xl font-semibold lg:text-[1.65rem] tracking-wide text-foreground">Shanti Palace</span>
        <span className="mt-1.5 hidden text-[10px] font-semibold uppercase tracking-[0.38em] text-primary lg:block">
          Discover the peace
        </span>
      </span>
    </span>
  );
}
