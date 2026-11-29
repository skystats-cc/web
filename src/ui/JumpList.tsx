import { useEffect, useRef, useState } from 'react';

export interface JumpItem {
  id: string;
  label: string;
}

/**
 * "On this page" list (legal, settings, upgrade).
 * - Clicking an item highlights it straight away and scrolls there; it stays until you scroll yourself.
 * - While scrolling, the active item is the last heading above a line 35% down the screen (not the
 *   top edge), so it works at any zoom or screen size.
 * - At the bottom of the page the last item always wins, because short end sections never reach the line.
 * Layout: `variant="pills"` is a wrapping row of pills; `variant="side"` is a sticky column that scrolls on its own.
 */
export function JumpList({ items, label = 'On this page', variant = 'side' }: { items: JumpItem[]; label?: string; variant?: 'side' | 'pills' }) {
  const [active, setActive] = useState(items[0]?.id ?? '');
  const lock = useRef(false);

  useEffect(() => {
    const spy = () => {
      if (lock.current) return;
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) {
        setActive(items[items.length - 1]?.id ?? '');
        return;
      }
      const line = window.innerHeight * 0.35;
      let current = items[0]?.id ?? '';
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= line) current = it.id;
      }
      setActive(current);
    };
    // Only a scroll the person does releases the click lock, not the smooth scroll the click started
    const release = () => (lock.current = false);
    const onKey = (e: KeyboardEvent) => ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) && release();
    spy();
    window.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('resize', spy);
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchmove', release, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', spy);
      window.removeEventListener('resize', spy);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchmove', release);
      window.removeEventListener('keydown', onKey);
    };
  }, [items]);

  return (
    <nav aria-label={label} className={`ui-jump ui-jump-${variant}`}>
      {variant === 'side' && <span className="ui-jump-title">{label}</span>}
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              aria-current={active === it.id ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault();
                lock.current = true;
                setActive(it.id);
                document.getElementById(it.id)?.scrollIntoView({ behavior: document.documentElement.dataset.motion === 'reduced' ? 'auto' : 'smooth', block: 'start' });
                window.history.replaceState(null, '', `#${it.id}`);
              }}
            >
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
