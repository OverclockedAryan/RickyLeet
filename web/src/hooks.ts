import { useEffect, useMemo, useRef, useState } from 'react';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Resolves after `ms`, or right away when the visitor asked for reduced motion. */
export const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, prefersReducedMotion() ? 0 : ms));

export const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);

/**
 * Keeps an element mounted for `ms` after `open` turns false so it can play an exit animation.
 * `closing` is true during that window.
 */
export function usePresence(open: boolean, ms: number) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) { setMounted(true); return; }
    const timer = window.setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : ms);
    return () => window.clearTimeout(timer);
  }, [open, ms]);
  return { mounted: open || mounted, closing: !open && mounted };
}

/**
 * FLIP list animation. Call `capture()` right before the list's data changes and `play()` in a
 * layout effect after it renders: every `[data-flip]` child that moved slides from its old spot.
 */
export function useFlip<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const positions = useRef(new Map<string, number>());
  return useMemo(() => {
    const measure = (callback: (key: string, top: number, element: HTMLElement) => void) => {
      const root = ref.current;
      if (!root) return;
      const origin = root.getBoundingClientRect().top;
      for (const element of root.querySelectorAll<HTMLElement>('[data-flip]')) callback(element.dataset.flip!, element.getBoundingClientRect().top - origin, element);
    };
    return {
      ref,
      capture() {
        positions.current.clear();
        measure((key, top) => positions.current.set(key, top));
      },
      play() {
        const before = positions.current;
        if (!before.size) return;
        if (!prefersReducedMotion()) measure((key, top, element) => {
          const previous = before.get(key);
          if (previous === undefined || Math.abs(previous - top) < 1) return;
          element.animate([{ transform: `translateY(${previous - top}px)` }, { transform: 'translateY(0)' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
        });
        before.clear();
      },
    };
  }, []);
}

/** Animates a number from its previous value (0 on first render) to `value`. */
export function useCountUp(value: number, ms = 700) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    const from = current.current;
    if (from === value || prefersReducedMotion()) { current.current = value; setShown(value); return; }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.min(1, (now - start) / ms);
      current.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

/** Re-renders every `ms` so relative times stay current. */
export function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(timer);
  }, [ms]);
  return now;
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3_600], ['minute', 60]];
export function timeAgo(time: number, now: number) {
  const seconds = Math.round((time - now) / 1000);
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  return 'just now';
}
