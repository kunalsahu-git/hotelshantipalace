import Image from 'next/image';
import { cn } from '@/lib/utils';

/** `footer` is a tighter-cropped, lighter version made to read clearly on the dark footer. */
export function Logo({ className, variant = 'default' }: { className?: string; variant?: 'default' | 'footer' }) {
  if (variant === 'footer') {
    return <Image src="/logo-footer.svg" alt="Hotel Shanti Palace" width={300} height={148} className={cn(className)} />;
  }
  return (
    <Image src="/logo-2x.svg" alt="Hotel Shanti Palace" width={160} height={60} priority className={cn(className)} />
  );
}
