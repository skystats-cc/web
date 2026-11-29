import { usePrefs, type Theme } from '../lib/prefs';
import { Segmented } from '../ui';

const OPTIONS: { key: Theme; label: string }[] = [
  { key: 'system', label: 'Device' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'oled', label: 'OLED' },
];

/** Light, dark, OLED black, or follow the device. Stored on this device. */
export function AppearancePicker({ className }: { className?: string }) {
  const { theme, set } = usePrefs();
  return <Segmented label="Appearance" value={theme} options={OPTIONS} onChange={(t) => set({ theme: t })} className={className} />;
}
