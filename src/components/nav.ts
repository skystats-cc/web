// Every page in the sidebar, grouped as on the Sidebar board. Settings, Admin and Sign out live in the profile menu.
export const ICONS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  dash: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  profile: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  coop: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  groups: 'M4 6h16M4 12h16M4 18h10',
  guild: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  status: 'M3 12h4l3-8 4 16 3-8h4',
  crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  panel: 'M3 4h18v16H3zM9 4v16',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  legal: 'M6 3h9l5 5v13H6zM14 3v6h6',
} as const;

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Only shown when signed in */
  auth?: boolean;
  gold?: boolean;
}
export interface NavSection {
  key: string;
  label: string;
  items: NavItem[];
}

export const NAV: NavSection[] = [
  { key: 'main', label: '', items: [{ href: '/', label: 'Home', icon: ICONS.home }, { href: '/dashboard', label: 'Dashboard', icon: ICONS.dash, auth: true }] },
  {
    key: 'you',
    label: 'YOU',
    items: [
      { href: '/profile', label: 'Profile', icon: ICONS.profile, auth: true },
      { href: '/coop', label: 'Co-op', icon: ICONS.coop, auth: true },
      { href: '/groups', label: 'Groups', icon: ICONS.groups, auth: true },
      { href: '/guild', label: 'Guild', icon: ICONS.guild, auth: true },
    ],
  },
  {
    key: 'site',
    label: 'SKYSTATS',
    items: [
      { href: '/download', label: 'Download', icon: ICONS.download },
      { href: '/status', label: 'Status', icon: ICONS.status },
      { href: '/upgrade', label: 'Upgrade', icon: ICONS.crown, gold: true },
    ],
  },
];

/** Top bar title for a path */
export function titleFor(path: string) {
  for (const s of NAV) for (const i of s.items) if (i.href !== '/' && (path === i.href || path.startsWith(`${i.href}/`))) return i.label;
  if (path.startsWith('/settings')) return 'Settings';
  if (path.startsWith('/staff')) return 'Admin';
  if (path.startsWith('/link') || path.startsWith('/paired')) return 'Link Minecraft';
  if (path.startsWith('/legal')) return 'Legal';
  if (path.startsWith('/p/')) return 'Player';
  return 'Home';
}
