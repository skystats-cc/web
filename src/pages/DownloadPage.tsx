import { useEffect, useMemo, useState } from 'react';
import { StoreButtons } from '../components/StoreButtons';
import { LINKS } from '../lib/links';
import { modReleases, type ModRelease } from '../lib/releases';
import { Badge, Button, Card, PageHeader, Segmented } from '../ui';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

const NEEDS = [
  { name: 'Fabric Loader 0.19.5 or newer', href: 'https://fabricmc.net/use/installer/', why: 'Loads mods. Install it for your Minecraft version.' },
  { name: 'Fabric API', href: 'https://modrinth.com/mod/fabric-api', why: 'A mod SkyStats builds on.' },
  { name: 'Fabric Language Kotlin', href: 'https://modrinth.com/mod/fabric-language-kotlin', why: 'Lets Fabric run mods written in Kotlin.' },
  { name: 'Java 25', href: 'https://adoptium.net/', why: 'The launcher usually brings its own, so you may already have it.' },
];

const FOLDERS = [
  { os: 'Windows', path: '%appdata%\\.minecraft\\mods', how: 'Press Win + R, paste the path and press Enter.' },
  { os: 'macOS', path: '~/Library/Application Support/minecraft/mods', how: 'In Finder choose Go, Go to Folder and paste the path.' },
  { os: 'Linux', path: '~/.minecraft/mods', how: '' },
];

type OS = 'Windows' | 'macOS' | 'Linux';
const guessOS = (): OS => {
  const p = `${navigator.userAgent} ${navigator.platform ?? ''}`;
  return /Mac/i.test(p) ? 'macOS' : /Linux|X11/i.test(p) && !/Android/i.test(p) ? 'Linux' : 'Windows';
};

export function DownloadPage() {
  const [releases, setReleases] = useState<ModRelease[] | undefined>(undefined);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const [mc, setMc] = useState<string | null>(null);
  const [os, setOs] = useState<OS>(guessOS);

  useEffect(() => {
    modReleases()
      .then((r) => {
        setReleases(r);
        setVersion(r[0]?.version ?? null);
      })
      .catch(() => setError(true));
  }, []);

  const release = releases?.find((r) => r.version === version) ?? null;
  // Keep the Minecraft version if the chosen release has it, otherwise fall back to its newest
  const jar = useMemo(() => release?.jars.find((j) => j.minecraft === mc) ?? release?.jars[0] ?? null, [release, mc]);
  const folder = FOLDERS.find((f) => f.os === os)!;

  return (
    <main className="wrap dl">
      <PageHeader title="Download SkyStats" lede="The SkyStats mod for Fabric. Choose your versions, download, and follow the steps." />

      <div className="dl-grid">
        <div className="dl-main">
          <Card title="1. Choose your version">
            {error ? (
              <p className="muted">
                Couldn&rsquo;t reach GitHub just now. Get the files from <a href={`${LINKS.modRepo}/releases`} target="_blank" rel="noreferrer">the releases page</a>.
              </p>
            ) : releases === undefined ? (
              <p className="muted">Finding the latest version…</p>
            ) : releases.length === 0 || !release || !jar ? (
              <p className="muted">The first release is on its way. Check back soon.</p>
            ) : (
              <div className="dl-pick">
                <label className="ui-field">
                  <span>SkyStats version</span>
                  <select value={release.version} onChange={(e) => setVersion(e.target.value)}>
                    {releases.map((r, i) => (
                      <option key={r.version} value={r.version}>
                        {r.version}
                        {i === 0 ? ' (latest)' : ''} · {dateFmt.format(new Date(r.publishedAt))}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="ui-field">
                  <span>Minecraft version</span>
                  <Segmented
                    label="Minecraft version"
                    value={jar.minecraft}
                    options={release.jars.map((j) => ({ key: j.minecraft, label: j.minecraft }))}
                    onChange={setMc}
                    className="dl-mc"
                  />
                </div>

                <div className="dl-file">
                  <div>
                    <strong>SkyStats {release.version} for Minecraft {jar.minecraft}</strong>
                    <span className="muted small jar-name">{jar.name} · {mb(jar.size)}</span>
                  </div>
                  <Button size="lg" href={jar.url} download>Download</Button>
                </div>
                <p className="muted small">
                  {release.url && <a href={release.url} target="_blank" rel="noreferrer">Release notes</a>}
                </p>
              </div>
            )}
            <StoreButtons />
          </Card>

          <Card title="2. Install">
            <ol className="dl-steps">
              <li>
                <strong>Install Fabric Loader</strong>
                <span>Run the <a href="https://fabricmc.net/use/installer/" target="_blank" rel="noreferrer">Fabric installer</a>, pick the Minecraft version you chose above and click Install.</span>
              </li>
              <li>
                <strong>Download the two helper mods</strong>
                <span>Get <a href="https://modrinth.com/mod/fabric-api" target="_blank" rel="noreferrer">Fabric API</a> and <a href="https://modrinth.com/mod/fabric-language-kotlin" target="_blank" rel="noreferrer">Fabric Language Kotlin</a> for the same Minecraft version.</span>
              </li>
              <li>
                <strong>Put all three files in your mods folder</strong>
                <Segmented label="Operating system" value={os} options={FOLDERS.map((f) => ({ key: f.os as OS, label: f.os }))} onChange={setOs} className="dl-os" />
                <code className="dl-path">{folder.path}</code>
                {folder.how && <span className="muted small">{folder.how}</span>}
              </li>
              <li>
                <strong>Start the game with the Fabric profile</strong>
                <span>Choose the <em>fabric-loader</em> profile in the Minecraft launcher, press Play and join Hypixel.</span>
              </li>
              <li>
                <strong>Link your account</strong>
                <span>Sign in with Discord on <a href="/link">the link page</a> and pair your Minecraft account. SkyStats starts recording when you are in SkyBlock.</span>
              </li>
            </ol>
          </Card>
        </div>

        <aside className="dl-side">
          <Card title="What you need" action={<Badge tone="neutral">Free</Badge>}>
            <ul className="dl-needs">
              {NEEDS.map((n) => (
                <li key={n.name}>
                  <a href={n.href} target="_blank" rel="noreferrer">{n.name}</a>
                  <span className="muted small">{n.why}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Need help?">
            <p className="muted small">If something doesn&rsquo;t work, check that all three files are in the mods folder and that Fabric Loader is installed for the same Minecraft version.</p>
            <Button variant="secondary" href={`${LINKS.modRepo}/issues`}>Report a problem</Button>
          </Card>
        </aside>
      </div>
    </main>
  );
}
