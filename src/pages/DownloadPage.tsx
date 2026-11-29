import { useEffect, useState } from 'react';
import { StoreButtons } from '../components/StoreButtons';
import { LINKS } from '../lib/links';
import { latestModRelease, type ModRelease } from '../lib/releases';
import { Button, Card, List, ListItem, PageHeader, Row } from '../ui';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

const NEEDS = [
  { name: 'Fabric Loader 0.19.5+', href: 'https://fabricmc.net/use/installer/' },
  { name: 'Fabric API', href: 'https://modrinth.com/mod/fabric-api' },
  { name: 'Fabric Language Kotlin', href: 'https://modrinth.com/mod/fabric-language-kotlin' },
  { name: 'Java 25', href: 'https://adoptium.net/' },
];

export function DownloadPage() {
  const [release, setRelease] = useState<ModRelease | null | undefined>(undefined);
  const [error, setError] = useState(false);
  useEffect(() => {
    latestModRelease()
      .then(setRelease)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="wrap narrow">
      <PageHeader title="Download SkyStats" lede="The SkyStats mod for Fabric. Pick the file for your Minecraft version." />

      <Card
        title={release ? `Version ${release.version}` : 'Latest version'}
        action={release && <span className="muted small">{dateFmt.format(new Date(release.publishedAt))}</span>}
      >
        {error ? (
          <p className="muted">
            Couldn&rsquo;t reach GitHub just now. Get the files from{' '}
            <a href={`${LINKS.modRepo}/releases`} target="_blank" rel="noreferrer">the releases page</a>.
          </p>
        ) : release === undefined ? (
          <p className="muted">Finding the latest version…</p>
        ) : release === null ? (
          <p className="muted">The first release is on its way. Check back soon.</p>
        ) : (
          <>
            <List>
              {release.jars.map((j) => (
                <ListItem key={j.name} trailing={<Button href={j.url} download>Download</Button>}>
                  <strong>Minecraft {j.minecraft}</strong>
                  <span className="muted small jar-name">{j.name} · {mb(j.size)}</span>
                </ListItem>
              ))}
            </List>
            <p className="muted small">
              <a href={release.url} target="_blank" rel="noreferrer">Release notes and older versions</a>
            </p>
          </>
        )}
        <Row>
          <StoreButtons />
        </Row>
      </Card>

      <Card title="You’ll also need">
        <List>
          {NEEDS.map((n) => (
            <ListItem key={n.name}>
              <a href={n.href} target="_blank" rel="noreferrer">{n.name}</a>
            </ListItem>
          ))}
        </List>
      </Card>

      <Card title="Install">
        <ol className="install-steps">
          <li>Install Fabric Loader for your Minecraft version with the Fabric installer.</li>
          <li>Put the SkyStats jar, Fabric API and Fabric Language Kotlin in your <code>mods</code> folder.</li>
          <li>Launch the game with the Fabric profile and join Hypixel. SkyStats starts recording when you&rsquo;re in SkyBlock.</li>
        </ol>
      </Card>
    </main>
  );
}
