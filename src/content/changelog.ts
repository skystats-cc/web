/**
 * Site changelog, newest first. Add an entry when something players will notice ships.
 * Keep each line short and written for players, not developers.
 */
export interface ChangelogEntry {
  date: string; // YYYY-MM-DD
  title: string;
  items?: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-11-29',
    title: 'A fresh start',
    items: [
      'New home page, a download page and a status page.',
      'Bazaar, profiles and the other tools are being rebuilt properly and will come back one by one.',
    ],
  },
  {
    date: '2026-11-28',
    title: 'Sign up with Discord',
    items: ['Sign up with Discord now and pair your Minecraft account later, from in game.'],
  },
  {
    date: '2026-11-27',
    title: 'Link your Minecraft account',
    items: ['Pair the SkyStats mod with the website using a one-time code. No passwords.'],
  },
];
