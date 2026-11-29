import type { Announcement } from '@skystats/api-client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Button } from '../ui';

const KEY = 'ss:dismissed-announcements';
const readDismissed = (): string[] => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

/** Staff announcements under the status bar. Info and warnings can be dismissed; critical ones stay. */
export function AnnouncementBar() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);
  useEffect(() => {
    const load = () => api.announcements().then((r) => setItems(Array.isArray(r?.announcements) ? r.announcements : [])).catch(() => {});
    void load();
    const t = setInterval(load, 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  const visible = items.filter((a) => a.level === 'critical' || !dismissed.includes(a.id));
  if (visible.length === 0) return null;
  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50);
    setDismissed(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* this visit only */
    }
  };
  return (
    <div className="announcements">
      {visible.map((a) => (
        <div key={a.id} className={`announcement level-${a.level}`} role={a.level === 'critical' ? 'alert' : 'status'}>
          <div className="wrap announcement-inner">
            <span>{a.message}</span>
            {a.level !== 'critical' && (
              <Button variant="secondary" size="sm" onClick={() => dismiss(a.id)} aria-label="Dismiss announcement">
                Dismiss
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
