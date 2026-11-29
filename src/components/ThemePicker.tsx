import { useAccountTheme } from '../lib/accountTheme';
import { Badge, Button, Card, Row, THEME_PRESETS, ThemeScope, type UiTheme } from '../ui';

const same = (a: UiTheme | null, b: UiTheme) => !!a && a.accent === b.accent && (a.accent2 ?? '') === (b.accent2 ?? '') && (a.angle ?? 135) === (b.angle ?? 135);

/** Paid: pick an accent and gradient for the whole site. Shows a live preview of each preset. */
export function ThemePicker() {
  const { canTheme, theme, setTheme } = useAccountTheme();
  if (!canTheme) return null;
  return (
    <Card title="Theme" action={<Badge tone="accent">Pro &amp; Max</Badge>}>
      <p className="muted small">Your colours across SkyStats. Saved on this device for now.</p>
      <div className="theme-grid">
        {THEME_PRESETS.map((p) => (
          <ThemeScope key={p.name} theme={p.theme}>
            <button type="button" className={`theme-swatch ${same(theme, p.theme) ? 'on' : ''}`} aria-pressed={same(theme, p.theme)} onClick={() => setTheme(p.theme)}>
              <span className="theme-swatch-fill" aria-hidden />
              <span>{p.name}</span>
            </button>
          </ThemeScope>
        ))}
      </div>
      <label className="small theme-custom">
        Custom colours
        <Row>
          <input type="color" aria-label="First colour" value={theme?.accent ?? '#00c805'} onChange={(e) => setTheme({ ...(theme ?? {}), accent: e.target.value })} />
          <input type="color" aria-label="Second colour" value={theme?.accent2 ?? theme?.accent ?? '#00c805'} onChange={(e) => setTheme({ accent: theme?.accent ?? '#00c805', ...theme, accent2: e.target.value })} />
          <Button variant="secondary" size="sm" onClick={() => setTheme(null)}>Reset</Button>
        </Row>
      </label>
    </Card>
  );
}
