import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A "done" state that holds for 1.5s (Copied ✓, Sent ✓), then goes back by itself.
 * `flash()` starts it again if it's already showing.
 */
export function useDone(holdMs = 1500): [boolean, () => void] {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const flash = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setDone(true);
    timer.current = setTimeout(() => setDone(false), holdMs);
  }, [holdMs]);
  return [done, flash];
}

/** Copy text, with a fallback for pages that aren't on https (local testing) */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    el.remove();
  }
}
