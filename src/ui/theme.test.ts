import { describe, expect, it } from 'vitest';
import { onColour, sanitizeTheme, themeVars } from './theme';

describe('ui theme', () => {
  it('turns a theme into CSS variables', () => {
    const v = themeVars({ accent: '#2bb3ff', accent2: '#5b5bff', angle: 90 }) as Record<string, string>;
    expect(v['--accent']).toBe('#2bb3ff');
    expect(v['--accent-gradient']).toBe('linear-gradient(90deg, #2bb3ff, #5b5bff)');
  });

  it('uses the accent twice when there is no second colour', () => {
    const v = themeVars({ accent: '#00c805' }) as Record<string, string>;
    expect(v['--accent-gradient']).toBe('linear-gradient(135deg, #00c805, #00c805)');
  });

  it('ignores invalid themes instead of breaking the page', () => {
    expect(themeVars({ accent: 'red; background: url(x)' })).toEqual({});
    expect(sanitizeTheme({ accent: '#00c805', accent2: 'nope', angle: 450 })).toEqual({ accent: '#00c805', angle: 90 });
  });

  it('picks readable text on the accent', () => {
    expect(onColour('#ffc53d')).toBe('#000');
    expect(onColour('#5b2bff')).toBe('#fff');
  });
});
