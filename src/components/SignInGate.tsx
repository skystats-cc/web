import { api } from '../lib/api';
import { Button } from '../ui';

/** Shown on signed-in pages when nobody is signed in */
export function SignInGate({ title, text }: { title: string; text: string }) {
  return (
    <main className="wrap">
      <div className="dash-empty">
        <h1 className="page-title">{title}</h1>
        <p className="muted">{text}</p>
        <Button variant="discord" href={api.discord.startUrl('login')}>Sign in with Discord</Button>
      </div>
    </main>
  );
}
