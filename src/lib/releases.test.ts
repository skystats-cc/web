import { describe, expect, it } from 'vitest';
import { mergeReleases, minecraftOf, toRelease, type ModRelease } from './releases';

describe('mod releases', () => {
  it('reads the Minecraft version from a jar name', () => {
    expect(minecraftOf('skystats-0.1.0+26.2.jar')).toBe('26.2');
    expect(minecraftOf('skystats-0.1.0+26.3.1.jar')).toBe('26.3.1');
    expect(minecraftOf('skystats-0.1.0+26.2-sources.jar')).toBeNull();
    expect(minecraftOf('checksums.txt')).toBeNull();
  });

  it('keeps only game jars, newest Minecraft first', () => {
    const r = toRelease({
      tag_name: 'v0.1.0', html_url: 'u', published_at: '2026-11-29T00:00:00Z', body: null, draft: false, prerelease: false,
      assets: [
        { name: 'skystats-0.1.0+26.2.jar', browser_download_url: 'a', size: 1 },
        { name: 'skystats-0.1.0+26.3.jar', browser_download_url: 'b', size: 1 },
        { name: 'skystats-0.1.0+26.3-sources.jar', browser_download_url: 'c', size: 1 },
      ],
    });
    expect(r.version).toBe('0.1.0');
    expect(r.jars.map((j) => j.minecraft)).toEqual(['26.3', '26.2']);
  });

  it('merges uploaded jars into the same GitHub release, uploaded wins', () => {
    const rel = (v: string, at: string, jars: [string, string][]): ModRelease => ({ version: v, url: v === '1.0.0' ? 'gh' : '', publishedAt: at, notes: '', jars: jars.map(([minecraft, url]) => ({ name: 'x.jar', url, size: 1, minecraft })) });
    const out = mergeReleases([rel('1.0.0', '2026-01-01', [['26.2', 'gh-26.2']])], [rel('1.0.0', '2026-01-02', [['26.2', 'own-26.2'], ['26.3', 'own-26.3']]), rel('1.1.0', '2026-02-01', [['26.3', 'own-b']])]);
    expect(out.map((r) => r.version)).toEqual(['1.1.0', '1.0.0']);
    expect(out[1]!.jars.map((j) => j.url)).toEqual(['own-26.3', 'own-26.2']);
    expect(out[1]!.url).toBe('gh');
  });
});
