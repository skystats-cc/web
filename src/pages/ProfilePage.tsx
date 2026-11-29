import { useEffect } from 'react';
import { Avatar, useIdentity } from '../components/Avatar';
import { useSession } from '../lib/session';
import { Badge, Button, Card, PageHeader } from '../ui';

/** Your profile is your Discord identity (one Discord user can have several Minecraft accounts). Built out later. */
export function ProfilePage() {
  const { account, loading } = useSession();
  const me = useIdentity();
  useEffect(() => {
    document.title = 'Profile · SkyStats';
  }, []);
  if (loading) return <main className="wrap narrow" />;
  if (!account || !me) {
    return (
      <main className="wrap narrow">
        <Card center title="Sign in to see your profile">
          <Button href="/link">Link Minecraft</Button>
        </Card>
      </main>
    );
  }
  return (
    <main className="wrap profile-page">
      <PageHeader title="Profile" lede="Your public face on SkyStats." />
      <Card>
        <div className="profile-card">
          <Avatar src={me.image} size={72} className="avatar-round" />
          <div className="profile-card-text">
            <h2>{me.name}</h2>
            {me.handle && <span className="muted">{me.handle}</span>}
            <span className="muted small">Playing as {me.minecraft}</span>
          </div>
          <Badge tone="neutral">Coming soon</Badge>
        </div>
      </Card>
    </main>
  );
}
