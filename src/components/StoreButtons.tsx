import { LINKS } from '../lib/links';

/** Modrinth and CurseForge buttons; each appears once its URL is set in lib/links.ts */
export function StoreButtons() {
  if (!LINKS.modrinth && !LINKS.curseforge) return null;
  return (
    <>
      {LINKS.modrinth && (
        <a className="button ghost" href={LINKS.modrinth} target="_blank" rel="noreferrer">
          Modrinth
        </a>
      )}
      {LINKS.curseforge && (
        <a className="button ghost" href={LINKS.curseforge} target="_blank" rel="noreferrer">
          CurseForge
        </a>
      )}
    </>
  );
}
