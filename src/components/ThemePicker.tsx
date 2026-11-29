import { useAccountTheme } from '../lib/accountTheme';
import { Badge, Button, Card, ColorPicker, Row, Switch, THEME_PRESETS, ThemeScope, type UiTheme } from '../ui';

const same = (a: UiTheme | null, b: UiTheme) => !!a && a.accent === b.accent && (a.accent2 ?? '') === (b.accent2 ?? '') && (a.angle ?? 135) === (b.angle ?? 135);

/** Paid: pick an accent and gradient for the whole site. Shows a live preview of each preset. */
export function ThemePicker() {
  const { canTheme, theme, setTheme, perks, setPerks } = useAccountTheme();
  if (!canTheme) return null;
  const accent = theme?.accent ?? '#00c805';
  return (
    <Card title="Theme" action={<Badge tone="accent">Pro &amp; Max</Badge>}>
      <p className="muted small">Your colours across SkyStats. Saved on this device for now.</p>
      <Switch checked={perks} onChange={setPerks} label="Show my perks" hint="Turn your theme off without losing it." />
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
      <div className="theme-custom">
        <span className="small muted">Custom gradient</span>
        <Row>
          <ColorPicker label="First colour" value={accent} onChange={(hex) => setTheme({ ...theme, accent: hex })} />
          <ColorPicker label="Second colour" value={theme?.accent2 ?? accent} onChange={(hex) => setTheme({ ...theme, accent, accent2: hex })} />
          <Button variant="secondary" onClick={() => setTheme(null)}>Reset</Button>
        </Row>
      </div>
    </Card>
  );
}
