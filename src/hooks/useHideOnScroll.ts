import { useEffect, useRef, useState, type RefObject } from 'react';

/** Pixels of scroll in one direction before the header changes state (ignores jitter). */
const DELTA = 8;

/**
 * Hides a sticky header while the user scrolls down and shows it again on any
 * scroll up ("headroom" pattern), so long pages such as PDFs get the full screen.
 *
 * Also publishes the header's visible height as `--app-header-offset` on <html>,
 * so other sticky elements (the PDF toolbar) can sit right below it, or at the
 * very top while it is hidden.
 *
 * `pinned` keeps the header visible (e.g. while the mobile menu is open).
 */
export function useHideOnScroll(ref: RefObject<HTMLElement | null>, pinned = false): boolean {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    lastY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const height = ref.current?.offsetHeight ?? 0;
      if (y <= height) {
        setHidden(false);
      } else if (y - lastY.current > DELTA) {
        setHidden(true);
      } else if (lastY.current - y > DELTA) {
        setHidden(false);
      } else {
        return; // small move: keep lastY so slow scrolls still add up
      }
      lastY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ref]);

  const isHidden = hidden && !pinned;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () =>
      root.style.setProperty('--app-header-offset', isHidden ? '0px' : `${el.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, isHidden]);

  return isHidden;
}
