import { LINKS } from '../lib/links';
import { Button } from '../ui';

/** Modrinth and CurseForge buttons; each appears once its URL is set in lib/links.ts */
export function StoreButtons({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <>
      {LINKS.modrinth && <Button variant="secondary" size={size} href={LINKS.modrinth} external>Modrinth</Button>}
      {LINKS.curseforge && <Button variant="secondary" size={size} href={LINKS.curseforge} external>CurseForge</Button>}
    </>
  );
}
