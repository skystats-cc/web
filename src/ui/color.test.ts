import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, normalizeHex } from './color';

describe('colour maths', () => {
  it('round-trips hex through HSV', () => {
    for (const hex of ['#00c805', '#ff7a59', '#2bb3ff', '#000000', '#ffffff', '#7c83ff']) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });
  it('reads pure colours', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe('#00ff00');
  });
  it('normalises typed hex', () => {
    expect(normalizeHex('ABC')).toBe('#aabbcc');
    expect(normalizeHex(' #00C805 ')).toBe('#00c805');
    expect(normalizeHex('red')).toBeNull();
  });
});
