import type { Entitlement, PrivacySettings } from '@skystats/api-client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Link, navigate } from '../lib/router';
import { AppearancePicker } from '../components/AppearancePicker';
import { ThemePicker } from '../components/ThemePicker';
import { useSession } from '../lib/session';
import { Button, Card, ChoiceDialog, ConfirmDialog, DangerRow, DangerZone, Notice, PageHeader, type ChoiceOption } from '../ui';

const FIELDS: { key: keyof PrivacySettings; title: string; help: string }[] = [
  { key: 'trackingEnabled', title: 'Record my money history', help: 'The SkyStats mod sends your purse and bank while you play. Turn this off to stop recording.' },
  { key: 'hideBank', title: 'Hide my coins from my co-op', help: 'Co-op members on SkyStats won’t see your purse or personal bank.' },
  { key: 'profilePublic', title: 'Public profile', help: 'Anyone can see a summary of your profiles at your public link and through the Discord bot.' },
  { key: 'showOnLeaderboards', title: 'Show me on leaderboards', help: 'Your name and coin gains can appear on public leaderboards.' },
  { key: 'allowActivityPings', title: 'Let my co-op get activity alerts', help: 'Co-op members can be told when you come online or start grinding.' },
  { key: 'discordPublic', title: 'Show my Minecraft name on Discord', help: 'People can find your Minecraft name with the bot\u2019s /whois, and you get the \u201cLinked\u201d role in the SkyStats server.' },
  { key: 'activityInsights', title: 'Label my sessions by activity', help: 'SkyStats guesses whether each session was farming, mining, combat and so on, from the drops the mod sees. Off unless you turn it on.' },
  { key: 'showTierRole', title: 'Show my plan as a Discord role', help: 'You get a Pro or Max role in the SkyStats Discord server.' },
];

type DataScope = 'money' | 'activity' | 'notifications';
const DATA_OPTIONS: ChoiceOption<DataScope>[] = [
  { key: 'money', label: 'Money history', description: 'Every purse and bank reading the mod has recorded, and the daily totals.' },
  { key: 'activity', label: 'Play sessions and activity', description: 'When you played, and the drops and events the mod saw.' },
  { key: 'notifications', label: 'Notifications', description: 'Alerts and messages SkyStats has sent you.' },
];
const SCOPE_NAMES: Record<DataScope, string> = { money: 'money history', activity: 'activity', notifications: 'notifications' };

type Pending = null | 'sessions' | 'discord' | 'data' | 'account';

/** Not in the generated API client yet (server: POST /v1/me/data/delete) */
async function deleteData(scopes: DataScope[]) {
  const res = await fetch('/v1/me/data/delete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ scopes, confirm: 'DELETE' }),
  });
  if (!res.ok) throw new Error(res.status === 429 ? 'Too many deletions in the last hour. Try again later.' : "Couldn't delete that data. Try again.");
  return (await res.json()) as { deleted: Partial<Record<DataScope, number>> };
}

export function SettingsPage() {
  const { account, loading, setAccount, logout } = useSession();
  const [s, setS] = useState<PrivacySettings | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [plan, setPlan] = useState<Entitlement | null>(null);
  const [discordLinked, setDiscordLinked] = useState(false);
  const [pending, setPending] = useState<Pending>(null);

  useEffect(() => {
    if (!account) return;
    api.me.privacy().then(setS).catch(() => setError("Couldn't load your settings."));
    api.billing.entitlement().then(setPlan).catch(() => setPlan(null));
    api.discord.status().then((d) => setDiscordLinked(d.linked)).catch(() => setDiscordLinked(false));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <main className="wrap narrow" />;
  if (!account) {
    return (
      <main className="wrap narrow">
        <Card center title="Sign in to change your privacy settings">
          <Button href="/link">Link Minecraft</Button>
        </Card>
      </main>
    );
  }

  async function toggle(key: keyof PrivacySettings) {
    if (!s) return;
    setSaving(key);
    try {
      setS(await api.me.updatePrivacy({ [key]: !s[key] }));
    } catch {
      setError("Couldn't save that change.");
    } finally {
      setSaving(null);
    }
  }

  async function openBillingPortal() {
    try {
      window.location.href = (await api.billing.portal()).url;
    } catch {
      setError('The billing portal isn\u2019t available right now.');
    }
  }

  const close = () => setPending(null);

  return (
    <main className="wrap narrow">
      <PageHeader
        title="Settings, privacy and data"
        lede={<>Everything that shares your data is off until you turn it on. Read the <Link href="/privacy">privacy notice</Link> to see what we keep and why.</>}
      />
      {error && <Notice tone="bad">{error}</Notice>}
      {done && <Notice tone="good">{done}</Notice>}

      <Card title="Privacy">
        <ul className="settings">
          {FIELDS.map((f) => (
            <li key={f.key}>
              <div>
                <strong>{f.title}</strong>
                <p className="muted small">{f.help}</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={s?.[f.key] ?? false} disabled={!s || saving !== null} onChange={() => void toggle(f.key)} />
                <span className="slider" aria-hidden />
                <span className="sr-only">{f.title}</span>
              </label>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Appearance">
        <p className="muted small">Light, dark, pure-black OLED, or follow your device. Saved on this device.</p>
        <AppearancePicker />
      </Card>

      <ThemePicker />

      {plan && plan.tier !== 'free' && (
        <Card title="Billing">
          <p className="muted small">You&rsquo;re on <span className="cap">{plan.tier}</span>. Change or cancel your plan and see invoices in the Stripe billing portal.</p>
          <Button onClick={() => void openBillingPortal()}>Manage billing</Button>
        </Card>
      )}

      <Card title="Your data">
        <p className="muted small">A JSON file with your account, profiles, money history, sessions, plan and the log of privacy changes. Free on every plan.</p>
        <Button href="/v1/me/export" download>
          Download my data
        </Button>
      </Card>

      <Card title="Sign out">
        <p className="muted small">Signs this browser out of {account.username}.</p>
        <Button variant="secondary" onClick={() => void logout().then(() => navigate('/'))}>
          Sign out
        </Button>
      </Card>

      <DangerZone>
        <DangerRow
          title="Sign out everywhere else"
          description="Ends every other website session. The mod on your computer stays signed in."
          action={<Button variant="danger-outline" onClick={() => setPending('sessions')}>Sign out others</Button>}
        />
        {discordLinked && (
          <DangerRow
            title="Disconnect Discord"
            description="You won't be able to sign in with Discord or use the bot as yourself until you connect it again."
            action={<Button variant="danger-outline" onClick={() => setPending('discord')}>Disconnect</Button>}
          />
        )}
        <DangerRow
          title="Delete data"
          description="Choose what to delete: money history, activity or notifications. Your account stays."
          action={<Button variant="danger-outline" onClick={() => setPending('data')}>Delete data</Button>}
        />
        <DangerRow
          title="Delete this account"
          description="Removes your account and everything in it straight away, and cancels any paid plan. This can't be undone."
          action={<Button variant="danger-outline" onClick={() => setPending('account')}>Delete account</Button>}
        />
      </DangerZone>

      <ConfirmDialog
        open={pending === 'sessions'}
        onClose={close}
        title="Sign out everywhere else?"
        confirmLabel="Sign out others"
        tone="danger"
        onConfirm={async () => {
          const r = await api.me.revokeOtherSessions();
          setDone(`Signed out of ${r.revoked} other ${r.revoked === 1 ? 'session' : 'sessions'}.`);
        }}
      >
        <p>Every other browser signed in as {account.username} will need to sign in again.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={pending === 'discord'}
        onClose={close}
        title="Disconnect Discord?"
        confirmLabel="Disconnect"
        tone="danger"
        onConfirm={async () => {
          await api.discord.unlink();
          setDiscordLinked(false);
          setDone('Discord disconnected.');
        }}
      >
        <p>You can connect it again any time.</p>
      </ConfirmDialog>

      <ChoiceDialog
        open={pending === 'data'}
        onClose={close}
        title="Delete data"
        confirmLabel="Delete forever"
        tone="danger"
        typeToConfirm="DELETE"
        options={DATA_OPTIONS}
        onConfirm={async (scopes) => {
          const r = await deleteData(scopes);
          const parts = scopes.map((k) => `${SCOPE_NAMES[k]} (${r.deleted[k] ?? 0})`);
          setDone(`Deleted ${parts.join(', ')}.`);
        }}
      >
        <p>Pick what to delete. It&rsquo;s gone straight away and can&rsquo;t be brought back. Download your data first if you want a copy.</p>
      </ChoiceDialog>

      <ConfirmDialog
        open={pending === 'account'}
        onClose={close}
        title="Delete your account?"
        confirmLabel="Delete my account"
        tone="danger"
        typeToConfirm="DELETE"
        onConfirm={async () => {
          await api.me.deleteAccount();
          setAccount(null);
          navigate('/');
        }}
      >
        <p>
          This removes {account.username}&rsquo;s account, money history and co-op data from SkyStats straight away, and cancels any paid
          plan. Stripe keeps invoices for as long as tax law requires.
        </p>
      </ConfirmDialog>
    </main>
  );
}
