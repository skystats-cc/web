import { useEffect, useState } from 'react';
import { DeviceIcon } from '../../components/icons';
import { api } from '../../lib/api';
import { describeDevice } from '../../lib/device';
import { Badge, Button, Card, Notice } from '../../ui';

type Row = Awaited<ReturnType<typeof api.me.sessions>>['sessions'][number];

function ago(iso: string | null) {
  if (!iso) return 'never used';
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 2) return 'active now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}

/** Everywhere you're signed in: browsers and the mod, with where and when, and a way to sign each out */
export function SessionsCard({ onSignOut, onSignOutOthers, refreshKey }: { onSignOut: () => void; onSignOutOthers: () => void; refreshKey: number }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () =>
    api.me
      .sessions()
      .then((r) => setRows(r.sessions))
      .catch(() => setError("Couldn't load your sessions."));
  useEffect(() => {
    void load();
  }, [refreshKey]);

  const revoke = async (id: string) => {
    setError(null);
    try {
      await api.me.revokeSession(id);
      await load();
    } catch {
      setError("Couldn't sign that one out.");
    }
  };

  return (
    <Card title="Where you're signed in">
      {error && <Notice tone="bad">{error}</Notice>}
      <ul className="set-sessions">
        {(rows ?? []).map((r) => {
          const d = describeDevice(r.kind, r.userAgent);
          return (
            <li key={r.id}>
              <span className="set-device"><DeviceIcon kind={d.icon} /></span>
              <span className="grow">
                <strong>{d.app}</strong> <span className="muted">on {d.platform}</span>
                <span className="muted small set-session-meta">
                  {r.current ? 'active now' : ago(r.lastUsedAt ?? r.createdAt)} · signed in {new Date(r.createdAt).toLocaleDateString()}
                </span>
              </span>
              {r.current ? <Badge tone="good">This device</Badge> : <Button size="sm" variant="secondary" onClick={() => void revoke(r.id)}>Sign out</Button>}
            </li>
          );
        })}
        {rows?.length === 0 && <li className="muted small">No sessions found.</li>}
      </ul>
      <div className="set-actions">
        <Button variant="secondary" onClick={onSignOut}>Sign out here</Button>
        <Button variant="secondary" onClick={onSignOutOthers}>Sign out everywhere else</Button>
      </div>
    </Card>
  );
}
