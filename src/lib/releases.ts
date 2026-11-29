import { LINKS } from './links';

export interface ModJar {
  name: string;
  url: string;
  size: number;
  minecraft: string; // "26.2"
}
export interface ModRelease {
  version: string;
  url: string;
  publishedAt: string;
  notes: string;
  jars: ModJar[];
}

interface GhRelease {
  tag_name: string;
  html_url: string;
  published_at: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string; size: number }[];
}

const repo = LINKS.modRepo.replace('https://github.com/', '');
const CACHE_KEY = 'ss:mod-releases';
const CACHE_MS = 10 * 60_000;

/** "skystats-0.1.0+26.2.jar" → "26.2"; sources and dev jars are skipped */
export function minecraftOf(jar: string): string | null {
  if (!jar.endsWith('.jar') || /-(sources|dev|javadoc)\.jar$/.test(jar)) return null;
  return /\+(\d+\.\d+(?:\.\d+)?)\.jar$/.exec(jar)?.[1] ?? null;
}

export function toRelease(r: GhRelease): ModRelease {
  const jars = r.assets
    .map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size, minecraft: minecraftOf(a.name) }))
    .filter((a): a is ModJar => a.minecraft !== null)
    .sort((a, b) => b.minecraft.localeCompare(a.minecraft, undefined, { numeric: true }));
  return { version: r.tag_name.replace(/^v/, ''), url: r.html_url, publishedAt: r.published_at, notes: r.body ?? '', jars };
}

async function githubReleases(): Promise<ModRelease[]> {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=20`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const list = (await res.json()) as GhRelease[];
  return list.filter((r) => !r.draft && !r.prerelease && r.assets.some((a) => minecraftOf(a.name))).map(toRelease);
}

interface UploadedBuild {
  version: string;
  minecraftVersion: string;
  filename: string;
  sizeBytes: number;
  notes: string | null;
  createdAt: string;
  url: string;
}

/** Jars staff uploaded in the admin area, grouped by mod version */
async function uploadedReleases(): Promise<ModRelease[]> {
  const res = await fetch('/v1/mod/builds');
  if (!res.ok) throw new Error(`builds ${res.status}`);
  const { builds } = (await res.json()) as { builds: UploadedBuild[] };
  const byVersion = new Map<string, ModRelease>();
  for (const b of builds) {
    const r = byVersion.get(b.version) ?? { version: b.version, url: '', publishedAt: b.createdAt, notes: b.notes ?? '', jars: [] };
    r.jars.push({ name: b.filename, url: b.url, size: b.sizeBytes, minecraft: b.minecraftVersion });
    if (b.createdAt > r.publishedAt) r.publishedAt = b.createdAt;
    if (!r.notes && b.notes) r.notes = b.notes;
    byVersion.set(b.version, r);
  }
  return [...byVersion.values()];
}

/** The same version on both sides becomes one release; an uploaded jar wins for its Minecraft version */
export function mergeReleases(github: ModRelease[], uploaded: ModRelease[]): ModRelease[] {
  const map = new Map(github.map((r) => [r.version, { ...r, jars: [...r.jars] }]));
  for (const u of uploaded) {
    const have = map.get(u.version);
    if (!have) {
      map.set(u.version, { ...u, jars: [...u.jars] });
      continue;
    }
    for (const j of u.jars) {
      const i = have.jars.findIndex((x) => x.minecraft === j.minecraft);
      if (i >= 0) have.jars[i] = j;
      else have.jars.push(j);
    }
    have.jars.sort((a, b) => b.minecraft.localeCompare(a.minecraft, undefined, { numeric: true }));
  }
  return [...map.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Recent published releases of the mod from GitHub, newest first (empty if there are none yet). Cached for 10 minutes. */
export async function modReleases(): Promise<ModRelease[]> {
  try {
    const hit = JSON.parse(window.sessionStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; value: ModRelease[] } | null;
    if (hit && Array.isArray(hit.value) && Date.now() - hit.at < CACHE_MS) return hit.value;
  } catch {
    /* no cache */
  }
  const [gh, own] = await Promise.allSettled([githubReleases(), uploadedReleases()]);
  if (gh.status === 'rejected' && own.status === 'rejected') throw gh.reason;
  const value = mergeReleases(gh.status === 'fulfilled' ? gh.value : [], own.status === 'fulfilled' ? own.value : []);
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), value }));
  } catch {
    /* fine */
  }
  return value;
}

/** Latest published release, or null if there isn't one yet */
export async function latestModRelease(): Promise<ModRelease | null> {
  return (await modReleases())[0] ?? null;
}
