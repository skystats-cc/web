import type { Entitlement, PrivacySettings } from '@skystats/api-client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Link, navigate } from '../lib/router';
import { AppearancePicker } from '../components/AppearancePicker';
import { ThemePicker } from '../components/ThemePicker';
import { usePrefs, type Motion, type NumberStyle } from '../lib/prefs';
import { useSession } from '../lib/session';
import { Button, Card, ChoiceDialog, ConfirmDialog, DangerRow, DangerZone, Notice, PageHeader, Segmented, Switch, type ChoiceOption } from '../ui';
import { AccountCard } from './settings/AccountCard';
import { ApiKeysCard } from './settings/ApiKeysCard';
import { NotificationsCard } from './settings/NotificationsCard';
import { PlanCard } from './settings/PlanCard';
import { SessionsCard } from './settings/SessionsCard';

type Group = 'recording' | 'sharing';
const FIELDS: { key: keyof PrivacySettings; title: string; help: string; group: Group }[] = [
  { key: 'trackingEnabled', title: 'Record my money history', help: 'The SkyStats mod sends your purse and bank while you play. Turn this off to stop recording.', group: 'recording' },
  { key: 'activityInsights', title: 'Label my sessions by activity', help: 'SkyStats guesses whether each session was farming, mining, combat and so on, from the drops the mod sees. Off unless you turn it on.', group: 'recording' },
  { key: 'hideBank', title: 'Hide my coins from my co-op', help: 'Co-op members on SkyStats won’t see your purse or personal bank.', group: 'sharing' },
  { key: 'profilePublic', title: 'Public profile', help: 'Anyone can see a summary of your profiles at your public link and through the Discord bot.', group: 'sharing' },
  { key: 'showOnLeaderboards', title: 'Show me on leaderboards', help: 'Your name and coin gains can appear on public leaderboards.', group: 'sharing' },
  { key: 'allowActivityPings', title: 'Let my co-op get activity alerts', help: 'Co-op members can be told when you come online or start grinding.', group: 'sharing' },
  { key: 'discordPublic', title: 'Show my Minecraft name on Discord', help: 'People can find your Minecraft name with the bot’s /whois, and you get the “Linked” role in the SkyStats server.', group: 'sharing' },
  { key: 'showTierRole', title: 'Show my plan as a Discord role', help: 'You get a Pro or Max role in the SkyStats Discord server.', group: 'sharing' },
];

type DataScope = 'money' | 'activity' | 'notifications';
const DATA_OPTIONS: ChoiceOption<DataScope>[] = [
  { key: 'money', label: 'Money history', description: 'Every purse and bank reading the mod has recorded, and the daily totals.' },
  { key: 'activity', label: 'Play sessions and activity', description: 'When you played, and the drops and events the mod saw.' },
  { key: 'notifications', label: 'Notifications', description: 'Alerts and messages SkyStats has sent you.' },
];
const SCOPE_NAMES: Record<DataScope, string> = { money: 'money history', activity: 'activity', notifications: 'notifications' };

const SECTIONS: [string, string][] = [['account', 'Account'], ['privacy', 'Privacy'], ['preferences', 'Preferences'], ['plan', 'Plan and data'], ['danger', 'Danger zone']];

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
  const [sessionsKey, setSessionsKey] = useState(0);
  const [active, setActive] = useState('account');
  const prefs = usePrefs();

  useEffect(() => {
    if (!account) return;
    api.me.privacy().then(setS).catch(() => setError("Couldn't load your settings."));
    api.billing.entitlement().then(setPlan).catch(() => setPlan(null));
    api.discord.status().then((d) => setDiscordLinked(d.linked)).catch(() => setDiscordLinked(false));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Highlight the section being read so the side list follows the page
  useEffect(() => {
    if (!account) return;
    const els = SECTIONS.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => Boolean(e));
    if (!('IntersectionObserver' in window) || els.length === 0) return;
    const seen = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        const top = els.find((el) => (seen.get(el.id) ?? 0) > 0);
        if (top) setActive(top.id);
      },
      { rootMargin: '-72px 0px -55% 0px', threshold: [0, 0.1, 1] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [account, s]);

  if (loading) return <main className="wrap settings-page" />;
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

  const close = () => setPending(null);
  const privacyCard = (title: string, group: Group, note: string) => (
    <Card title={title}>
      <p className="muted small">{note}</p>
      <div className="set-switches">
        {FIELDS.filter((f) => f.group === group).map((f) => (
          <Switch key={f.key} checked={s?.[f.key] ?? false} onChange={() => void toggle(f.key)} label={f.title} hint={f.help} />
        ))}
      </div>
    </Card>
  );

  return (
    <main className="wrap settings-page">
      <PageHeader
        title="Settings"
        lede={<>Everything that shares your data is off until you turn it on. Read the <Link href="/privacy">privacy notice</Link> to see what we keep and why.</>}
      />
      {error && <Notice tone="bad">{error}</Notice>}
      {done && <Notice tone="good">{done}</Notice>}

      <div className="set-layout">
        <nav className="set-nav" aria-label="Settings sections">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={active === id ? 'on' : undefined} aria-current={active === id ? 'true' : undefined} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{label}</a>
          ))}
        </nav>

        <div className="set-content">
          <section id="account" className="set-section" aria-label="Account">
            <div className="set-grid">
              <AccountCard onDisconnect={() => setPending('discord')} />
              <SessionsCard refreshKey={sessionsKey} onSignOut={() => void logout().then(() => navigate('/'))} onSignOutOthers={() => setPending('sessions')} />
            </div>
          </section>

          <section id="privacy" className="set-section" aria-label="Privacy">
            <div className="set-grid">
              {privacyCard('Recording', 'recording', 'What the mod records about you while you play.')}
              {privacyCard('Sharing', 'sharing', 'What other people can see. All of it starts off.')}
            </div>
          </section>

          <section id="preferences" className="set-section" aria-label="Preferences">
            <div className="set-grid">
              <NotificationsCard />
              <div className="set-col">
                <Card title="Display">
                  <p className="muted small">Saved on this device.</p>
                  <AppearancePicker />
                  <Segmented
                    label="Number style"
                    value={prefs.numbers}
                    options={[{ key: 'compact', label: 'Compact (1.2M)' }, { key: 'full', label: 'Full (1,200,000)' }]}
                    onChange={(n: NumberStyle) => prefs.set({ numbers: n })}
                  />
                  <Switch checked={prefs.motion === 'full'} onChange={(v) => prefs.set({ motion: (v ? 'full' : 'reduced') as Motion })} label="Animations" hint="Scroll effects, fades and moving charts. Off, everything appears at once." />
                  <Switch checked={prefs.palette === 'colourblind'} onChange={(v) => prefs.set({ palette: v ? 'colourblind' : 'default' })} label="Colour-blind friendly colours" hint="Blue and orange instead of green and red." />
                </Card>
                <ThemePicker />
              </div>
            </div>
          </section>

          <section id="plan" className="set-section" aria-label="Plan and data">
            <div className="set-grid">
              <div className="set-col">
                <PlanCard plan={plan} />
                <Card title="Your data">
                  <p className="muted small">A JSON file with your account, profiles, money history, sessions, plan and the log of privacy changes. Free on every plan.</p>
                  <Button href="/v1/me/export" download>
                    Download my data
                  </Button>
                </Card>
              </div>
              <ApiKeysCard />
            </div>
          </section>

          <section id="danger" className="set-section" aria-label="Danger zone">
            <DangerZone>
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
          </section>
        </div>
      </div>


      <ConfirmDialog
        open={pending === 'sessions'}
        onClose={close}
        title="Sign out everywhere else?"
        confirmLabel="Sign out others"
        tone="danger"
        onConfirm={async () => {
          const r = await api.me.revokeOtherSessions();
          setDone(`Signed out of ${r.revoked} other ${r.revoked === 1 ? 'session' : 'sessions'}.`);
          setSessionsKey((k) => k + 1);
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
