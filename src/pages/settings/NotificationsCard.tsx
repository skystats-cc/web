import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { Card, Notice, Switch } from '../../ui';

type Prefs = Awaited<ReturnType<typeof api.alerts.prefs>>;
const ROWS: { key: keyof Pick<Prefs, 'dailyDigest' | 'weeklyRecap' | 'coopActivity' | 'mayorReminder' | 'patchNotes' | 'outages'>; label: string; hint: string }[] = [
  { key: 'dailyDigest', label: 'Daily digest', hint: 'A short summary of your day.' },
  { key: 'weeklyRecap', label: 'Weekly recap', hint: 'How your week went.' },
  { key: 'coopActivity', label: 'Co-op activity', hint: 'When your co-op members come online or start grinding.' },
  { key: 'mayorReminder', label: 'Mayor reminders', hint: 'Before an election closes.' },
  { key: 'patchNotes', label: 'SkyBlock patch notes', hint: 'When Hypixel posts new patch notes.' },
  { key: 'outages', label: 'Outages', hint: 'When SkyBlock goes down or comes back.' },
];

/** What SkyStats may message you about. Everything is off until you turn it on. */
export function NotificationsCard() {
  const { discord } = useSession();
  const [p, setP] = useState<Prefs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    api.alerts.prefs().then(setP).catch(() => setError("Couldn't load your notification settings."));
  }, []);

  const set = async (patch: Partial<Prefs>) => {
    setSaving(true);
    setError(null);
    try {
      setP(await api.alerts.updatePrefs(patch));
    } catch {
      setError("Couldn't save that change.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Notifications">
      {error && <Notice tone="bad">{error}</Notice>}
      {!discord && <Notice>Notifications arrive by Discord message. Connect Discord in Account first.</Notice>}
      <Switch checked={p?.discordDm ?? false} onChange={(v) => void set({ discordDm: v })} label="Send me Discord messages" hint="Needed for everything below." />
      <div className={`set-switches ${p?.discordDm ? '' : 'off'}`}>
        {ROWS.map((r) => (
          <Switch key={r.key} checked={p?.[r.key] ?? false} onChange={(v) => void set({ [r.key]: v })} label={r.label} hint={r.hint} />
        ))}
      </div>
      {saving && <span className="muted small">Saving…</span>}
    </Card>
  );
}
