export interface AdminLink {
  label: string;
  href: string;
  note: string;
}

/** Shortcuts for the places staff end up in. Edit this list to add or remove one. */
export const LINK_GROUPS: { title: string; links: AdminLink[] }[] = [
  {
    title: 'Hosting and network',
    links: [
      { label: 'Cloudflare dashboard', href: 'https://dash.cloudflare.com', note: 'DNS, the tunnel, Turnstile and caching' },
      { label: 'Cloudflare Zero Trust', href: 'https://one.dash.cloudflare.com', note: 'Tunnel status and access rules' },
    ],
  },
  {
    title: 'Discord',
    links: [
      { label: 'Developer portal', href: 'https://discord.com/developers/applications', note: 'The SkyStats application, bot token and OAuth redirects' },
      { label: 'Discord status', href: 'https://discordstatus.com', note: 'Is Discord having a bad day?' },
    ],
  },
  {
    title: 'Code and releases',
    links: [
      { label: 'GitHub organisation', href: 'https://github.com/skystats-cc', note: 'Repositories, pull requests and Actions' },
      { label: 'Server pull requests', href: 'https://github.com/skystats-cc/server/pulls', note: 'API and worker' },
      { label: 'Web pull requests', href: 'https://github.com/skystats-cc/web/pulls', note: 'This website' },
      { label: 'Mod releases', href: 'https://github.com/skystats-cc/mod/releases', note: 'Published jars on GitHub' },
    ],
  },
  {
    title: 'Data and billing',
    links: [
      { label: 'Hypixel developer dashboard', href: 'https://developer.hypixel.net', note: 'API key and rate limits' },
      { label: 'Hypixel status', href: 'https://status.hypixel.net', note: 'Server and API incidents' },
      { label: 'Stripe dashboard', href: 'https://dashboard.stripe.com', note: 'Payments, subscriptions and webhooks' },
    ],
  },
  {
    title: 'Our own pages',
    links: [
      { label: 'Public status page', href: '/status', note: 'What players see' },
      { label: 'Download page', href: '/download', note: 'Where the mod is listed' },
    ],
  },
];
