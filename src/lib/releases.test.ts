import { describe, expect, it } from 'vitest';
import { minecraftOf, toRelease } from './releases';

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
});
