import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Button, Card, ConfirmDialog, Notice } from '../../ui';

type Key = Awaited<ReturnType<typeof api.platform.apiKeys>>['keys'][number];
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Keys for the public SkyStats API. A new key is shown once, then only its first characters. */
export function ApiKeysCard() {
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const [revoke, setRevoke] = useState<Key | null>(null);

  const load = () => api.platform.apiKeys().then((r) => setKeys(r.keys)).catch(() => setKeys([]));
  useEffect(() => void load(), []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const k = await api.platform.createApiKey(name.trim());
      setFresh(k.key);
      setName('');
      await load();
    } catch {
      setError("Couldn't create a key. You may have reached the limit, or your plan doesn't include API keys.");
    }
  };

  return (
    <Card title="API keys">
      <p className="muted small">Use SkyStats data in your own tools. Keys act as you, so keep them private.</p>
      {error && <Notice tone="bad">{error}</Notice>}
      {fresh && (
        <Notice tone="good">
          Copy your new key now, it won&rsquo;t be shown again: <code className="set-key">{fresh}</code>
        </Notice>
      )}
      {keys && keys.length > 0 && (
        <ul className="set-keys">
          {keys.map((k) => (
            <li key={k.id}>
              <span className="grow">
                <strong>{k.name}</strong>
                <span className="muted small"> {k.prefix}… · made {dateFmt.format(new Date(k.createdAt))}{k.lastUsedAt ? ` · used ${dateFmt.format(new Date(k.lastUsedAt))}` : ' · never used'}</span>
              </span>
              <Button size="sm" variant="danger-outline" onClick={() => setRevoke(k)}>Revoke</Button>
            </li>
          ))}
        </ul>
      )}
      <form className="set-newkey" onSubmit={(e) => void create(e)}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. My spreadsheet" aria-label="Key name" maxLength={40} />
        <Button type="submit" disabled={name.trim().length < 2}>Create key</Button>
      </form>
      <ConfirmDialog
        open={revoke !== null}
        onClose={() => setRevoke(null)}
        title={`Revoke ${revoke?.name ?? 'key'}?`}
        confirmLabel="Revoke"
        tone="danger"
        onConfirm={async () => {
          if (!revoke) return;
          await api.platform.revokeApiKey(revoke.id);
          await load();
        }}
      >
        <p>Anything using this key stops working straight away.</p>
      </ConfirmDialog>
    </Card>
  );
}
