import type { Entitlement, PrivacySettings } from '@skystats/api-client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Link, navigate } from '../lib/router';
import { useAccountTheme } from '../lib/accountTheme';
import { PRICES, gbp } from '../lib/pricing';
import { SignInGate } from '../components/SignInGate';
import { usePrefs, type Motion, type NumberStyle, type Theme } from '../lib/prefs';
import { useSession } from '../lib/session';
import { discordApi } from '../lib/social2';
import { Button, Card, ChoiceDialog, ColorPicker, ConfirmDialog, DangerConfirm, JumpList, Notice, Pills, Switch, THEME_PRESETS, ThemeScope, useToast, type ChoiceOption, type UiTheme } from '../ui';
import { AccountCard } from './settings/AccountCard';
import { ApiKeysCard } from './settings/ApiKeysCard';
import { NotificationsCard } from './settings/NotificationsCard';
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

const SECTIONS = [
  { id: 'account', label: 'Account' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'plan', label: 'Plan' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'api', label: 'API keys' },
  { id: 'data', label: 'Your data' },
  { id: 'danger', label: 'Danger zone' },
];
const MODES: { key: Theme; label: string }[] = [{ key: 'system', label: 'Device' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }, { key: 'oled', label: 'OLED' }];
const sameTheme = (a: UiTheme | null, b: UiTheme) => !!a && a.accent === b.accent && (a.accent2 ?? '') === (b.accent2 ?? '');
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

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
  const prefs = usePrefs();
  const { tier, theme, setTheme } = useAccountTheme();
  const toast = useToast();

  useEffect(() => {
    if (!account) return;
    api.me.privacy().then(setS).catch(() => setError("Couldn't load your settings."));
    api.billing.entitlement().then(setPlan).catch(() => setPlan(null));
    api.discord.status().then((d) => setDiscordLinked(d.linked)).catch(() => setDiscordLinked(false));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps


  if (loading) return <main className="wrap settings-page" />;
  if (!account) return <SignInGate title="Settings" text="Sign in to change your settings." />;

  async function toggle(key: keyof PrivacySettings) {
    if (!s) return;
    setSaving(key);
    const before = s[key];
    try {
      setS(await api.me.updatePrivacy({ [key]: !before }));
      toast('Saved', { undo: () => void api.me.updatePrivacy({ [key]: before }).then(setS) });
    } catch {
      setError("Couldn't save that change.");
    } finally {
      setSaving(null);
    }
  }

  const close = () => setPending(null);
  const portal = async () => {
    try {
      window.location.href = (await api.billing.portal()).url;
    } catch {
      throw new Error('Billing isn’t available right now. Try again in a minute.');
    }
  };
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
      {error && <Notice tone="bad">{error}</Notice>}
      {done && <Notice tone="good">{done}</Notice>}

      <div className="set-layout">
        <div className="set-side">
          <h1 className="set-title">Settings</h1>
          <JumpList items={SECTIONS} label="Settings sections" />
        </div>

        <div className="set-content">
          <section id="account" className="set-section" aria-labelledby="acc-h">
            <h2 id="acc-h" className="set-h">Account</h2>
            <AccountCard onDisconnect={() => setPending('discord')} />
          </section>

          <section id="privacy" className="set-section" aria-labelledby="priv-h">
            <h2 id="priv-h" className="set-h">Privacy</h2>
            <p className="muted small set-lede">Everything that shares your data is off until you turn it on. The <Link href="/legal/privacy-notice">privacy notice</Link> says what we keep and why.</p>
            <div className="set-grid">
              {privacyCard('Recording', 'recording', 'What the mod records about you while you play.')}
              {privacyCard('Sharing', 'sharing', 'What other people can see. All of it starts off.')}
            </div>
          </section>

          <section id="appearance" className="set-section" aria-labelledby="look-h">
            <h2 id="look-h" className="set-h">Appearance</h2>
            <Card>
              <div className="set-field">
                <span className="set-label">Theme {tier === 'free' && <Link href="/upgrade" className="set-pro">Pro</Link>}</span>
                <div className="set-themes" role="radiogroup" aria-label="Theme">
                  {THEME_PRESETS.map((p) => (
                    <ThemeScope key={p.name} theme={p.theme}>
                      <button type="button" role="radio" aria-checked={tier !== 'free' && sameTheme(theme, p.theme)} disabled={tier === 'free'} className="set-theme" onClick={() => (setTheme(p.theme), toast(`Theme: ${p.name}`))}>
                        <span className="set-chip" aria-hidden />
                        <span>{p.name}</span>
                      </button>
                    </ThemeScope>
                  ))}
                </div>
                {tier !== 'free' && (
                  <div className="ui-row set-custom">
                    <span className="muted small">Custom</span>
                    <ColorPicker label="First colour" value={theme?.accent ?? '#00c805'} onChange={(hex) => setTheme({ ...theme, accent: hex })} />
                    <ColorPicker label="Second colour" value={theme?.accent2 ?? theme?.accent ?? '#00c805'} onChange={(hex) => setTheme({ ...theme, accent: theme?.accent ?? '#00c805', accent2: hex })} />
                    <Button variant="secondary" size="sm" onClick={() => setTheme(null)}>Reset</Button>
                  </div>
                )}
              </div>
              <div className="set-field set-inline">
                <span className="set-label">Mode</span>
                <Pills label="Mode" value={prefs.theme} options={MODES} onChange={(t) => prefs.set({ theme: t })} />
              </div>
              <div className="set-field set-inline">
                <span className="set-label">Numbers</span>
                <Pills label="Number style" value={prefs.numbers} options={[{ key: 'compact', label: '1.2M' }, { key: 'full', label: '1,200,000' }]} onChange={(n: NumberStyle) => prefs.set({ numbers: n })} />
              </div>
              <div className="set-switches">
                <Switch checked={prefs.motion === 'full'} onChange={(v) => prefs.set({ motion: (v ? 'full' : 'reduced') as Motion })} label="Animations" hint="Also follows your device’s reduced-motion setting. Off, things still change colour but nothing moves." />
                <Switch checked={prefs.palette === 'colourblind'} onChange={(v) => prefs.set({ palette: v ? 'colourblind' : 'default' })} label="Colour-blind friendly colours" hint="Blue and orange instead of green and red." />
              </div>
              <p className="muted small">Saved on this device.</p>
            </Card>
          </section>

          <section id="plan" className="set-section set-strip" aria-labelledby="plan-h">
            <span>
              <h2 id="plan-h" className="set-h">Plan · <span className={tier === 'free' ? '' : 'gold-text'}>{tier === 'free' ? 'Free' : tier === 'pro' ? 'Pro' : 'Max'}</span></h2>
              <span className="muted small">
                {tier === 'free'
                  ? '30 days of history, 1 price alert.'
                  : plan?.status === 'comp'
                    ? `Given to you by SkyStats${plan.currentPeriodEnd ? ` · until ${dateFmt.format(new Date(plan.currentPeriodEnd))}` : ''}`
                    : `${plan?.cancelAtPeriodEnd ? 'Ends' : 'Renews'}${plan?.currentPeriodEnd ? ` ${dateFmt.format(new Date(plan.currentPeriodEnd))}` : ''}`}
              </span>
            </span>
            <span className="ui-row">
              {tier !== 'free' && plan?.status !== 'comp' && <Button variant="secondary" onClick={() => void portal()}>Manage billing</Button>}
              {tier === 'free' && <Button variant="gold" href="/upgrade">Upgrade · from {gbp(PRICES.pro.month)}</Button>}
              {tier === 'pro' && <Button variant="gold-soft" href="/upgrade">Upgrade to Max</Button>}
            </span>
          </section>

          <section id="notifications" className="set-section" aria-labelledby="not-h">
            <h2 id="not-h" className="set-h">Notifications</h2>
            <NotificationsCard />
          </section>

          <section id="sessions" className="set-section" aria-labelledby="ses-h">
            <h2 id="ses-h" className="set-h">Sessions</h2>
            <SessionsCard refreshKey={sessionsKey} onSignOut={() => void logout().then(() => navigate('/'))} onSignOutOthers={() => setPending('sessions')} />
          </section>

          <section id="api" className="set-section" aria-labelledby="api-h">
            <h2 id="api-h" className="set-h">API keys</h2>
            <ApiKeysCard />
          </section>

          <section id="data" className="set-section set-strip" aria-labelledby="data-h">
            <span>
              <h2 id="data-h" className="set-h">Your data</h2>
              <span className="muted small">Everything we hold about you, as JSON. Free on every plan.</span>
            </span>
            <Button variant="secondary" href="/v1/me/export" download>Download my data</Button>
          </section>

          <section id="danger" className="set-section" aria-labelledby="danger-h">
            <h2 id="danger-h" className="set-h danger">Danger zone</h2>
            <div className="ui-danger-box">
              <DangerConfirm
                title="Sign out everywhere"
                description="Ends every session on every device, including the mod. You sign in again with Discord."
                label="Sign out everywhere"
                warn="The mod stops sending data until you sign in again."
                word="SIGN OUT"
                onConfirm={async () => {
                  await api.me.revokeOtherSessions();
                  await logout();
                  navigate('/');
                }}
              />
              <DangerConfirm
                title="Reset tracking history"
                description="Wipes coins, sessions, drops and notifications. Your accounts stay linked and tracking starts again from now."
                label="Reset history"
                warn="This deletes all history for this Minecraft account. It can’t be undone."
                word="RESET"
                onConfirm={async () => {
                  await deleteData(['money', 'activity', 'notifications']);
                  setDone('History reset. Tracking starts again from now.');
                }}
              />
              <DangerConfirm
                title="Delete some data"
                description="Pick what to delete: money history, activity or notifications."
                label="Choose data"
                warn="You pick the data on the next step."
                word="DELETE"
                onConfirm={() => setPending('data')}
              />
              {discordLinked && (
                <DangerConfirm
                  title="Disconnect Discord"
                  description="Disconnects Discord from all your Minecraft accounts. You won't be able to sign in with Discord or use the bot as yourself until you connect it again."
                  label="Disconnect"
                  warn="Make sure you can still sign in another way, or link Minecraft again from /link."
                  word="DISCONNECT"
                  onConfirm={async () => {
                    if (!(await discordApi.unlinkAll())) throw new Error('Couldn’t disconnect Discord. Try again.');
                    setDiscordLinked(false);
                    setDone('Discord disconnected.');
                  }}
                />
              )}
              {tier !== 'free' && plan?.status !== 'comp' && (
                <DangerConfirm
                  title={`Cancel ${tier === 'pro' ? 'Pro' : 'Max'}`}
                  description={`You keep ${tier === 'pro' ? 'Pro' : 'Max'}${plan?.currentPeriodEnd ? ` until ${dateFmt.format(new Date(plan.currentPeriodEnd))}` : ' to the end of the period'}, then move to Free. History older than 30 days is hidden, not deleted.`}
                  label="Cancel plan"
                  warn="You finish cancelling in Stripe's billing page. You can rejoin any time."
                  word="CANCEL"
                  onConfirm={portal}
                />
              )}
              <DangerConfirm
                title="Delete account"
                description="Deletes your account, linked accounts and all history for good. Any plan is cancelled."
                label="Delete account"
                warn="This can’t be undone. Stripe keeps invoices for as long as tax law requires."
                word={account.username}
                onConfirm={async () => {
                  await api.me.deleteAccount();
                  setAccount(null);
                  navigate('/');
                }}
              />
            </div>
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

    </main>
  );
}
