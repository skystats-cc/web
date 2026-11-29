import type { Account, Pairing } from '@skystats/api-client';
import { SkystatsApiError } from '@skystats/api-client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { avatarUrl, mmss } from '../lib/format';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import { Button, Notice, copyText } from '../ui';

type State =
  | { step: 'loading' }
  | { step: 'waiting'; pairing: Pairing }
  | { step: 'expired' }
  | { step: 'done'; account: Account; discordBlocked: boolean }
  | { step: 'error'; message: string };

/**
 * /link, for the first and any extra Minecraft account. Opens on the big code and a copy bar.
 * Copy pops to "Copied ✓" and the green dot turns into a spinner. Mod help sits behind a toggle.
 * Ends on a short "Linked as X" screen (this replaces /paired for Minecraft).
 */
export function LinkPage() {
  const session = useSession();
  const [state, setState] = useState<State>({ step: 'loading' });
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [setup, setSetup] = useState(false);
  const started = useRef(false);
  const discordNotice = DISCORD_RESULTS[new URLSearchParams(window.location.search).get('discord') ?? ''];

  const newCode = useCallback(async () => {
    setState({ step: 'loading' });
    setCopied(false);
    try {
      setState({ step: 'waiting', pairing: await api.pairing.create() });
    } catch (err) {
      setState({
        step: 'error',
        message: err instanceof SkystatsApiError && err.status === 429 ? 'Too many codes requested. Wait a minute and try again.' : "Couldn't reach SkyStats. Try again in a moment.",
      });
    }
  }, []);

  // Already signed in: show who, with "Link another". Otherwise get a code straight away.
  useEffect(() => {
    if (session.loading || started.current) return;
    started.current = true;
    if (session.account) setState({ step: 'done', account: session.account, discordBlocked: false });
    else void newCode();
  }, [session.loading, session.account, newCode]);

  // Countdown + poll. Keeps polling while the tab is in the background: the player is in game.
  useEffect(() => {
    if (state.step !== 'waiting') return;
    const { pairing } = state;
    const expiresAt = new Date(pairing.expiresAt).getTime();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      if (Date.now() > expiresAt) return setState({ step: 'expired' });
      try {
        const res = await api.pairing.poll(pairing.id, pairing.secret);
        if (res.status === 'linked' && res.account) {
          session.setAccount(res.account);
          setState({ step: 'done', account: res.account, discordBlocked: res.discordLinked === false });
          void session.reload();
        } else if (res.status === 'expired') setState({ step: 'expired' });
      } catch {
        // transient; next poll retries
      }
    }, pairing.pollIntervalSeconds * 1000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [state, session]);

  // Stay signed in: the server ties the new code to your Discord, so the account that claims it joins
  // your account list (more than one needs Pro or Max). This browser then switches to the new account.
  const linkAnother = () => void newCode();

  return (
    <div className="linkflow">
      <header className="lf-top">
        <Link href="/" className="side-brand">
          <img src="/favicon.svg" alt="" width={18} height={18} />
          <span>SkyStats</span>
        </Link>
      </header>
      <main id="content" className="lf-main">
        {state.step === 'done' ? (
          <section className="lf-done fx-in">
            <img className="lf-head" src={avatarUrl(state.account.uuid, 80)} alt="" width={80} height={80} />
            <div>
              <h1>Linked as {state.account.username}</h1>
              <p className="muted">Stats appear as you play.</p>
            </div>
            {state.discordBlocked && (
              <Notice tone="warn">
                Your Discord is already on another Minecraft account. More than one needs Pro or Max, so this one is linked on its own.
              </Notice>
            )}
            <div className="ui-row ui-row-center">
              <Button size="lg" href="/dashboard">Dashboard</Button>
              <Button size="lg" variant="secondary" onClick={linkAnother}>Link another</Button>
            </div>
          </section>
        ) : (
          <section className="lf-code">
            <h1>Link your Minecraft account</h1>
            {session.pending && (
              <p className="muted small">
                Signed in with Discord as {session.pending.discordUsername ?? 'you'}.{' '}
                <button type="button" className="link-button" onClick={() => void session.logout().then(() => newCode())}>Not you?</button>
              </p>
            )}
            {discordNotice && !session.pending && <Notice>{discordNotice}</Notice>}

            {state.step === 'loading' && <span className="lf-big lf-skel" aria-label="Getting a code" />}
            {state.step === 'error' && (
              <>
                <Notice tone="bad">{state.message}</Notice>
                <Button onClick={() => void newCode()}>Try again</Button>
              </>
            )}
            {state.step === 'expired' && (
              <>
                <span className="lf-big dim" aria-hidden>------</span>
                <p className="muted">That code expired. Codes last 10 minutes and work once.</p>
                <Button onClick={() => void newCode()}>Get a new code</Button>
              </>
            )}
            {state.step === 'waiting' && (
              <>
                <span className="lf-big" aria-label={`Your code: ${state.pairing.code}`}>{state.pairing.code.replace(/-/g, '')}</span>
                <div className="lf-bar">
                  <code>{state.pairing.command}</code>
                  <button
                    type="button"
                    key={copied ? 'c' : 'n'}
                    className={`ui-btn ui-btn-primary ui-btn-md lf-copy ${copied ? 'fx-pop' : ''}`}
                    onClick={() => void copyText(state.pairing.command).then(() => setCopied(true))}
                  >
                    {copied && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                    )}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="lf-status" role="status">
                  {copied ? <span className="fx-spinner" aria-hidden /> : <span className="lf-dot" aria-hidden />}
                  <span className={copied ? '' : 'muted'}>{copied ? 'Paste it in chat, waiting for you…' : 'Waiting for confirmation in game'}</span>
                  <span className="muted">· {mmss(new Date(state.pairing.expiresAt).getTime() - now)}</span>
                </p>
                <p className="lf-warn muted small">Only run codes you got from this page yourself.</p>
              </>
            )}

            <div className="lf-help">
              <button type="button" className="lf-toggle" aria-expanded={setup} aria-controls="lf-setup" onClick={() => setSetup(!setup)}>
                Don’t have the mod?
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
              {setup && (
                <div id="lf-setup" className="lf-setup fx-in">
                  <span>
                    Fabric, Minecraft 26.2+. Drop it in <code>mods</code>, launch, then use the code above.
                  </span>
                  <Button variant="secondary" href="/download">Download</Button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

const DISCORD_RESULTS: Record<string, string> = {
  not_linked: 'That Discord account isn’t on SkyStats yet. Link Minecraft here first.',
  signed_up: 'Signed in with Discord. Link your Minecraft account to finish.',
  cancelled: 'Discord sign-in was cancelled.',
  expired: 'That sign-in link expired. Try again.',
  invalid: 'Sign-in didn’t match this browser. Try again.',
  unavailable: 'Discord sign-in isn’t working right now. You can still link with Minecraft here.',
};
