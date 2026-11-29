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
const CACHE_KEY = 'ss:mod-release';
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

/** Latest published release of the mod from GitHub, or null if there isn't one yet. Cached for 10 minutes. */
export async function latestModRelease(): Promise<ModRelease | null> {
  try {
    const hit = JSON.parse(window.sessionStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; value: ModRelease | null } | null;
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  } catch {
    /* no cache */
  }
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const list = (await res.json()) as GhRelease[];
  const latest = list.find((r) => !r.draft && !r.prerelease && r.assets.some((a) => minecraftOf(a.name)));
  const value = latest ? toRelease(latest) : null;
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), value }));
  } catch {
    /* fine */
  }
  return value;
}
