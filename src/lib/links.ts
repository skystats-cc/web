/** Outside links. Set a store URL once the mod is listed there and its button appears on the site. */
export const LINKS = {
  github: 'https://github.com/skystats-cc',
  modRepo: 'https://github.com/skystats-cc/mod',
  /** Discord server invite. The footer's Discord link appears once this is set. */
  discord: null as string | null,
  modrinth: null as string | null,
  curseforge: null as string | null,
  /** Production status page. Locally (or anywhere not on skystats.cc) the same page is at /status. */
  statusHost: 'status.skystats.cc',
};

export const onStatusHost = () => window.location.hostname.startsWith('status.');

/** On status.skystats.cc, site links (sidebar, footer, profile menu) go back to the main site */
export const siteBase = () => (onStatusHost() ? 'https://skystats.cc' : '');

/** Where the status page lives from here: the subdomain in production, /status everywhere else */
export function statusHref() {
  const h = window.location.hostname;
  return h === 'skystats.cc' || h === 'www.skystats.cc' ? `https://${LINKS.statusHost}` : '/status';
}
