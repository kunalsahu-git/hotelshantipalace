import { cn } from '@/lib/utils';

interface AnimateInProps {
  children: React.ReactNode;
  className?: string;
  /** Staggers the reveal slightly (ms-style value, e.g. index * 100). */
  delay?: number;
  animation?: 'fade-up' | 'fade-in' | 'scale-in' | 'slide-in-left';
  as?: React.ElementType;
}

/**
 * Scroll-reveal that runs entirely in CSS (`animation-timeline: view()`, see globals.css).
 * No client JS, no IntersectionObserver, and nothing is hidden before hydration —
 * browsers without scroll-driven animation support simply show the content.
 */
export function AnimateIn({
  children,
  className,
  delay = 0,
  animation = 'fade-up',
  as: Tag = 'div',
}: AnimateInProps) {
  const start = Math.min(Math.round(delay / 10), 30);
  return (
    <Tag
      className={cn('scroll-reveal', className)}
      data-reveal={animation}
      style={delay ? ({ '--reveal-start': `${start}%` } as React.CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
