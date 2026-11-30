import { expect, test, type Page } from '@playwright/test';

async function mockApi(page: Page) {
  await page.route('**/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    switch (url.pathname) {
      case '/v1/status':
        return json({ indicator: 'none', description: 'All systems operational', components: [], incidents: [], checkedAt: new Date().toISOString() });
      case '/v1/me':
        return json({ error: 'unauthorized', message: 'Sign in required' }, 401);
      case '/v1/api/status':
        return json({ api: 'ok', version: null, upstream: null, docs: '' });
      case '/v1/api/latency':
        return json({
          range: url.searchParams.get('range') ?? '1h',
          bucketSeconds: 60,
          buckets: Array.from({ length: 30 }, (_, i) => ({ t: new Date(Date.now() - (30 - i) * 60_000).toISOString(), avgMs: 40 + (i % 5), maxMs: 60, samples: 1, failed: 0 })),
          summary: { samples: 30, avgMs: 42, p95Ms: 44, minMs: 40, uptimePercent: 100 },
        });
      case '/v1/news':
        return json({ news: [{ id: 'https://hypixel.net/threads/1', title: 'SkyBlock 0.23.1', publishedAt: new Date().toISOString() }] });
      default:
        return json({ error: 'not_found', message: 'mocked' }, 404);
    }
  });
}

const release = {
  tag_name: 'v0.1.0', html_url: 'https://github.com/skystats-cc/mod/releases/tag/v0.1.0', published_at: '2026-11-29T10:00:00Z', body: '', draft: false, prerelease: false,
  assets: [
    { name: 'skystats-0.1.0+26.2.jar', browser_download_url: 'https://github.com/skystats-cc/mod/releases/download/v0.1.0/skystats-0.1.0+26.2.jar', size: 250_000 },
    { name: 'skystats-0.1.0+26.3.jar', browser_download_url: 'https://github.com/skystats-cc/mod/releases/download/v0.1.0/skystats-0.1.0+26.3.jar', size: 250_000 },
  ],
};

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await page.route(/\/(healthz|readyz)$/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await page.route('https://api.github.com/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([release]) }));
});

test('home page explains the product and leads to sign-in and the mod', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Know exactly where your coins come from.');
  await expect(page.getByRole('region', { name: 'What you get' })).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: 'Sign in with Discord' })).toHaveAttribute('href', /discord/);
  await expect(page.getByRole('link', { name: 'Download the mod' })).toHaveAttribute('href', '/download');
  // The example chart is steps only: straight across and straight up or down
  const d = await page.locator('.landing svg path').first().getAttribute('d');
  expect(d ?? '').not.toMatch(/[CQSAL]/);
});

test('download page has a version picker with install steps', async ({ page }) => {
  await page.goto('/download');
  await expect(page.getByText('SkyStats 0.1.0 for Minecraft 26.3')).toBeVisible(); // newest Minecraft version first
  await page.getByRole('radio', { name: '26.2' }).click();
  await expect(page.getByText('SkyStats 0.1.0 for Minecraft 26.2')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: '2. Install' })).toBeVisible();
  await page.getByRole('radio', { name: 'macOS' }).click();
  await expect(page.getByText('~/Library/Application Support/minecraft/mods')).toBeVisible();
});

test('status page shows services, response time, incidents, a way back and a Hypixel link', async ({ page, isMobile }) => {
  await page.goto('/status');
  // Small indicator in the header, no big banner and no outage header while all is well
  await expect(page.locator('.sp2-sum')).toContainText('4/4 up');
  await expect(page.getByText('All systems operational')).toHaveCount(0);
  await expect(page.locator('.sp2-alert')).toHaveCount(0);
  const svc = page.getByRole('region', { name: 'Services' });
  await expect(svc.getByText('Database')).toBeVisible();
  await expect(svc.locator('.sp2-bars').first().locator('.sp2-day')).toHaveCount(90);
  // The shared sidebar is there with Status active
  await expect(page.getByRole('complementary', { name: 'Main' }).getByRole('link', { name: 'Status' })).toHaveAttribute('aria-current', 'page');
  const rt = page.getByRole('region', { name: 'API response time' });
  await expect(rt).toContainText('42 ms');
  await rt.getByRole('radio', { name: '7d' }).click();
  await expect(rt.getByRole('radio', { name: '7d' })).toHaveAttribute('aria-checked', 'true');
  // The graph only runs straight across and straight up or down
  const d = await rt.locator('path.sp2-line').getAttribute('d');
  expect(d).toMatch(/^[MHV0-9., -]+$/);
  // Hovering shows the time and the ping
  await rt.locator('svg.sp2-spark').hover();
  await expect(rt.getByRole('status')).toContainText('ms');
  await expect(page.getByRole('region', { name: 'Incident log' })).toBeVisible();
  // The jump rail is for wide screens; phones scroll one column
  if (!isMobile) await expect(page.getByRole('navigation', { name: 'On this page' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to skystats.cc' })).toHaveAttribute('href', '/');
  await expect(page.getByRole('link', { name: 'status.hypixel.net ↗' })).toHaveAttribute('href', 'https://status.hypixel.net');
  await expect(page.locator('.site-footer2')).toContainText('Not affiliated with Hypixel');
});

test('status page shows a full-width header while something is down', async ({ page }) => {
  await page.route(/\/readyz$/, (route) => route.fulfill({ status: 503, body: '' }));
  await page.goto('/status');
  await expect(page.locator('.sp2-alert')).toContainText('Database is down');
  await expect(page.locator('.sp2-sum')).toContainText('3/4 up');
  await expect(page.getByRole('region', { name: 'Incident log' })).toContainText('ongoing');
});

test('the shared footer is on app and legal pages but not the staff area', async ({ page }) => {
  for (const path of ['/', '/upgrade', '/legal/cookies']) {
    await page.goto(path);
    const foot = page.locator('.site-footer2');
    await expect(foot.getByRole('navigation', { name: 'Product' })).toBeVisible();
    await expect(foot.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/legal/privacy-notice');
    await expect(foot).not.toContainText(/\d+\/\d+ up/);
  }
  await page.goto('/staff');
  await expect(page.locator('.site-footer2')).toHaveCount(0);
});

test('a paid account can theme the site', async ({ page }) => {
  const account = { uuid: '00000000000040008000000000000def', username: 'DevPlayer', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  await page.route('**/v1/me', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(account) }));
  await page.route('**/v1/me/privacy', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/v1/me/entitlement', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tier: 'max', status: 'comp', currentPeriodEnd: null, cancelAtPeriodEnd: false, graceUntil: null, retentionDays: null, features: [] }) }),
  );
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'Ocean' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))).toBe('#2bb3ff');
  await page.reload();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))).toBe('#2bb3ff');
});

test('removed pages fall back to the home page', async ({ page }) => {
  for (const path of ['/bazaar', '/developers', '/me']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Know exactly where your coins come from.');
  }
});

test('signed-out sidebar offers Discord sign-in', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('/');
  await expect(page.locator('.topbar').getByRole('link', { name: 'Sign in with Discord' })).toHaveAttribute('href', /discord/);
  await expect(page.locator('.sidebar').getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', /discord/);
});

test('mobile menu opens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#main-nav')).toBeVisible();
  await page.locator('#main-nav').getByText('Home').click();
  await expect(page).toHaveURL(/\/$/);
});

test('top bar and sidebar items never wrap onto two lines', async ({ page }) => {
  for (const width of [1440, 1200, 1000, 800]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');
    const tall = await page.evaluate(() =>
      [...document.querySelectorAll('.topbar a.button, .topbar button, .topbar .status-pill, .sidebar .side-link, .sidebar a.button')]
        .filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height > 44)
        .map((e) => e.textContent?.trim()),
    );
    expect(tall, `at ${width}px`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('Discord sign-up: pair Minecraft, then the linked screen', async ({ page }) => {
  const account = { uuid: '0123456789abcdef0123456789abcdef', username: 'Tester', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  let linked = false;
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/v1/me') return linked ? json(account) : json({ error: 'unauthorized', message: 'x' }, 401);
    if (path === '/v1/auth/pending') return linked ? json({ error: 'unauthorized', message: 'x' }, 401) : json({ discordId: '5', discordUsername: 'newplayer', createdAt: new Date().toISOString(), expiresAt: new Date().toISOString() });
    if (path === '/v1/pairing') return json({ id: '00000000-0000-0000-0000-000000000001', code: 'BNFC-M6BJ', command: '/skystats link BNFC-M6BJ', secret: 'x'.repeat(30), expiresAt: new Date(Date.now() + 6e5).toISOString(), pollIntervalSeconds: 1 }, 201);
    if (path.endsWith('/poll')) {
      linked = true;
      return json({ status: 'linked', account, discordLinked: true });
    }
    if (path === '/v1/me/discord') return json({ enabled: true, linked: true, discordUsername: 'newplayer', linkedAt: new Date().toISOString() });
    if (path === '/v1/status') return json({ indicator: 'none', description: 'All systems operational', components: [], incidents: [], checkedAt: new Date().toISOString() });
    return json({ flags: {} });
  });
  await page.goto('/link?discord=signed_up');
  await expect(page.getByText('Signed in with Discord as newplayer.')).toBeVisible();
  await expect(page.getByText('/skystats link BNFC-M6BJ')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Linked as Tester' })).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
});

test('danger zone: type to confirm, then pick what to delete', async ({ page }) => {
  const account = { uuid: '00000000000040008000000000000def', username: 'DevPlayer', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  let sent: unknown = null;
  await page.route('**/v1/me', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(account) }));
  await page.route('**/v1/me/privacy', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/v1/me/data/delete', async (r) => {
    sent = r.request().postDataJSON();
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ deleted: { money: 12 } }) });
  });
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Danger zone' })).toBeVisible();
  await page.getByRole('button', { name: 'Choose data' }).click();
  const unlock = page.getByRole('button', { name: 'I understand, choose data' });
  await expect(unlock).toBeDisabled();
  await page.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('DELETE');
  await unlock.click();
  const dialog = page.getByRole('dialog', { name: 'Delete data' });
  const confirm = dialog.getByRole('button', { name: 'Delete forever' });
  await expect(confirm).toBeDisabled();
  await dialog.getByText('Money history').click();
  await dialog.getByRole('textbox').fill('DELETE');
  await confirm.click();
  await expect(page.getByText('Deleted money history (12).')).toBeVisible();
  expect(sent).toEqual({ scopes: ['money'], confirm: 'DELETE' });
});


test('staff can open the admin area and give a player Max', async ({ page }) => {
  const account = { uuid: '00000000000040008000000000000def', username: 'DevPlayer', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  let sent: unknown = null;
  await page.route('**/v1/me', (r) => r.fulfill(json(account)));
  await page.route('**/v1/me/staff', (r) => r.fulfill(json({ staff: true })));
  await page.route('**/v1/staff/overview', (r) => r.fulfill(json({ counts: { accounts: 1284, newThisWeek: 63 }, plans: [{ tier: 'max', status: 'comp', n: 3 }], lateJobs: [] })));
  await page.route('**/v1/staff/server', (r) =>
    r.fulfill(json({
      host: { hostname: 'laptop', cores: 8, cpuPercent: 12, load: { one: 0.5, five: 0.4, fifteen: 0.3 }, memory: { total: 16e9, used: 4e9, available: 12e9, swapTotal: 0, swapUsed: 0 }, disk: null, uptimeSeconds: 3600, battery: null, temperatureC: null, api: { rss: 1e8, heapUsed: 5e7, uptimeSeconds: 60, node: 'v22' }, history: [], sampleEverySeconds: 15 },
      database: { sizeBytes: 1e9, connections: 5, maxConnections: 100, uptimeSeconds: 3600, biggest: [] },
      queues: [],
    })),
  );
  await page.route('**/v1/staff/trends**', (r) =>
    r.fulfill(json({ days: [{ day: '2026-11-28', signups: 4, activePlayers: 10, sessions: 12, staffActions: 1 }, { day: '2026-11-29', signups: 9, activePlayers: 14, sessions: 20, staffActions: 0 }], modVersions: [{ version: '0.9.2', players: 311 }], funnel: { total: 1284, discordLinked: 977, everUsedMod: 407, trackingOn: 1190 } })),
  );
  await page.route('**/v1/staff/users?**', (r) =>
    r.fulfill(json({ users: [{ accountId: '11111111-1111-4111-8111-111111111111', uuid: '069a79f444e94726a5befca90e38aaf5', username: 'Notch', createdAt: '2026-11-20T10:00:00Z', bannedAt: null, modLastSeenAt: null, tier: 'free', status: 'none', discordUsername: null }] })),
  );
  await page.route('**/v1/staff/users/*/membership', async (r) => {
    sent = r.request().postDataJSON();
    await r.fulfill(json({ tier: 'max', status: 'comp', currentPeriodEnd: null, cancelAtPeriodEnd: true, graceUntil: null, retentionDays: null, features: [] }));
  });
  await page.goto('/staff');
  await expect(page.getByText('STAFF ONLY')).toBeVisible();
  await expect(page.getByText('1,284').first()).toBeVisible();
  await expect(page.getByText('laptop · up')).toBeVisible();
  await expect(page.getByRole('img', { name: /New players per day: 13 in total/ })).toBeVisible();
  await expect(page.getByText('0.9.2')).toBeVisible();
  await page.getByRole('tab', { name: 'Players' }).click();
  await page.getByRole('searchbox').fill('Notch');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: 'Change plan' }).click();
  const dialog = page.getByRole('dialog', { name: "Change Notch's plan" });
  await dialog.getByText('Max', { exact: true }).click();
  await dialog.getByRole('radio', { name: '90 days' }).click();
  await dialog.getByRole('button', { name: 'Give Max for 90 days' }).click();
  await expect(page.getByText('Notch now has Max.')).toBeVisible();
  expect(sent).toEqual({ tier: 'max', days: 90 });
});

test('profile menu: plan, upgrade to Max, links, staff only for staff', async ({ page }) => {
  const account = { uuid: '00000000000040008000000000000def', username: 'DevPlayer', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/v1/me', (r) => r.fulfill(json(account)));
  await page.route('**/v1/me/staff', (r) => r.fulfill(json({ staff: false })));
  await page.route('**/v1/me/entitlement', (r) => r.fulfill(json({ tier: 'pro', status: 'active', currentPeriodEnd: null, cancelAtPeriodEnd: false, graceUntil: null, retentionDays: null, features: [] })));
  await page.addInitScript(() => window.localStorage.setItem('ss:account-theme', JSON.stringify({ accent: '#ff7a59', accent2: '#ff3d77' })));
  await page.goto('/');
  const html = page.locator('html');
  // On phones the sidebar is a drawer behind the menu button
  const openAccount = async () => {
    const toggle = page.getByRole('button', { name: 'Menu' });
    if ((await toggle.isVisible()) && (await page.locator('.app.menu-open').count()) === 0) await toggle.click();
    await page.locator('.side-user').click();
  };
  await expect.poll(() => html.evaluate((e) => e.style.getPropertyValue('--accent'))).toBe('#ff7a59');

  await openAccount();
  const menu = page.getByRole('region', { name: 'Account menu' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Admin' })).toHaveCount(0); // not staff

  await expect(menu.getByRole('radiogroup', { name: 'Appearance' })).toHaveCount(0);
  // Pro sees a way up to Max and a way to manage the plan; the perks switch is gone, the theme just applies
  await expect(menu.getByRole('link', { name: 'Upgrade to Max' })).toHaveAttribute('href', '/upgrade');
  await expect(menu.getByRole('link', { name: 'Manage plan' })).toBeVisible();
  await expect(menu.getByRole('switch')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await openAccount();
  await menu.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(menu).toHaveCount(0); // closes on navigation
  await page.getByRole('radio', { name: 'OLED' }).click(); // appearance lives in Settings
  await expect(html).toHaveAttribute('data-theme', 'oled');
});


test('animations can be turned off', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Coming soon')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('ss:motion', 'reduced'));
  await page.reload();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.motion)).toBe('reduced');
  // Off means nothing moves: no transforms on press or entry animations
  await expect(page.locator('.ld-hero')).toHaveCSS('animation-name', 'none');
});

test('settings shows where you are signed in, with a Discord profile and removable accounts', async ({ page }) => {
  const account = { uuid: '00000000000040008000000000000def', username: 'IronmanAndyy', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  let removed: string | null = null;
  await page.route('**/v1/me', (r) => r.fulfill(json(account)));
  await page.route('**/v1/me/privacy', (r) => r.fulfill(json({})));
  await page.route('**/v1/me/discord', (r) => r.fulfill(json({ enabled: true, linked: true, discordUsername: 'tbiren', discordName: 'Display Name', avatarUrl: null, linkedAt: new Date().toISOString() })));
  await page.route('**/v1/me/accounts', (r) => r.fulfill(json({ accounts: [{ uuid: account.uuid, username: 'IronmanAndyy', current: true }, { uuid: 'a'.repeat(32), username: 'AltAccount', current: false }] })));
  await page.route(/\/v1\/me\/accounts\/[0-9a-f]{32}$/, async (r) => {
    removed = r.request().url().split('/').pop()!;
    await r.fulfill({ status: 204 });
  });
  await page.route('**/v1/me/sessions', (r) =>
    r.fulfill(json({ sessions: [
      { id: '1', kind: 'web', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36', createdAt: new Date().toISOString(), lastUsedAt: new Date().toISOString(), expiresAt: new Date().toISOString(), current: true },
      { id: '2', kind: 'mod', userAgent: 'SkyStats/0.1.0 (Linux)', createdAt: new Date().toISOString(), lastUsedAt: null, expiresAt: new Date().toISOString(), current: false },
    ] })),
  );
  await page.goto('/settings');
  const sessions = page.locator('.set-sessions');
  await expect(sessions.getByText('Chrome')).toBeVisible();
  await expect(sessions.getByText('on Windows')).toBeVisible();
  await expect(sessions.getByText('Minecraft mod')).toBeVisible();
  // Discord display name and @name, not the Minecraft name
  await expect(page.locator('.set-name')).toHaveText('Display Name');
  await expect(page.locator('.set-identity').getByText('@tbiren')).toBeVisible();
  // Settings is one column on phones, so nothing is squeezed or pushed off screen
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect.poll(() => removed).toBe('a'.repeat(32));
});

test('the settings list follows you down the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  const account = { uuid: '00000000000040008000000000000def', username: 'DevPlayer', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() };
  await page.route('**/v1/me', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(account) }));
  await page.route('**/v1/me/privacy', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.setViewportSize({ width: 1400, height: 700 });
  await page.goto('/settings');
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await expect(nav.locator('[aria-current="location"]')).toHaveText('Account');
  await nav.getByRole('link', { name: 'Danger zone' }).click();
  // A click sets the item straight away (and holds it until you scroll yourself)
  await expect(nav.locator('[aria-current="location"]')).toHaveText('Danger zone', { timeout: 5000 });
  const top = await nav.evaluate((e) => e.getBoundingClientRect().top);
  expect(top).toBeGreaterThan(0);
  expect(top).toBeLessThan(200); // still on screen after scrolling
});
