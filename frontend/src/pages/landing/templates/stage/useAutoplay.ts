import { useEffect, useRef, useState } from "react";

/** True while the element is on screen, so loops only run when seen. */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

/**
 * Autoplay that politely gets out of the way: `paused` is true for a few
 * seconds after the visitor touches anything, then the loop carries on.
 */
export function useTakeover(idleMs = 7000) {
  const [paused, setPaused] = useState(false);
  const t = useRef<number>();
  useEffect(() => () => window.clearTimeout(t.current), []);
  const touch = () => {
    setPaused(true);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setPaused(false), idleMs);
  };
  return [paused, touch] as const;
}

export const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
