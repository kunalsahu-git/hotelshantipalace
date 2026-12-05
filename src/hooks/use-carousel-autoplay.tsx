'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Autoplay from 'embla-carousel-autoplay';
import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CarouselApi } from '@/components/ui/carousel';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  );
}

/**
 * Autoplay for an Embla carousel that is kind to users: no autoplay at all when the OS asks for
 * reduced motion, stops for good after the user interacts, pauses on hover, and can be paused/resumed
 * with a button (render <AutoplayToggle /> when `canAutoplay`).
 */
export function useCarouselAutoplay(delay: number) {
  const reduced = usePrefersReducedMotion();
  const plugin = useMemo(
    () => (reduced ? null : Autoplay({ delay, stopOnInteraction: true, stopOnMouseEnter: true })),
    [delay, reduced]
  );
  const [api, setApi] = useState<CarouselApi>();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!api || !plugin) {
      setPlaying(false);
      return;
    }
    const sync = () => setPlaying(plugin.isPlaying());
    sync();
    // Autoplay's own events are not in Embla's event typings.
    const events = ['autoplay:play', 'autoplay:stop', 'select', 'reInit'] as unknown as 'select'[];
    events.forEach((e) => api.on(e, sync));
    return () => {
      events.forEach((e) => api.off(e, sync));
    };
  }, [api, plugin]);

  const toggle = useCallback(() => {
    if (!plugin) return;
    if (plugin.isPlaying()) plugin.stop();
    else plugin.play();
  }, [plugin]);

  return {
    plugins: plugin ? [plugin] : [],
    setApi,
    playing,
    toggle,
    canAutoplay: !!plugin,
  };
}

export function AutoplayToggle({
  playing,
  onToggle,
  className,
  label = 'slideshow',
}: {
  playing: boolean;
  onToggle: () => void;
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={playing ? `Pause ${label}` : `Play ${label}`}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded-full border bg-background/80 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}
