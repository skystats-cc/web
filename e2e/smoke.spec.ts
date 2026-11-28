import { expect, test, type Page } from '@playwright/test';

const products = [
  { id: 'ENCHANTED_DIAMOND', name: 'Enchanted Diamond', buyPrice: 172000, sellPrice: 165000, margin: 7000, buyVolume: 1, sellVolume: 1, buyMovingWeek: 1, sellMovingWeek: 1, buyOrders: 1, sellOrders: 1, updatedAt: new Date().toISOString() },
];

async function mockApi(page: Page) {
  await page.route('**/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    switch (url.pathname) {
      case '/v1/status':
        return json({ indicator: 'none', description: 'All systems operational', components: [], incidents: [], checkedAt: new Date().toISOString() });
      case '/v1/me':
        return json({ error: 'unauthorized', message: 'Sign in required' }, 401);
      case '/v1/flags':
        return json({ flags: {} });
      case '/v1/bazaar':
        return json({ products });
      case '/v1/news':
        return json({ news: [{ id: 'https://hypixel.net/threads/1', title: 'SkyBlock 0.23.1', publishedAt: new Date().toISOString() }] });
      default:
        return json({ error: 'not_found', message: 'mocked' }, 404);
    }
  });
}

test.beforeEach(async ({ page }) => mockApi(page));

test('home page shows Hypixel status', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('All systems operational').first()).toBeVisible();
});

test('command palette finds a bazaar item and opens it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard shortcut test is desktop only');
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', { name: 'Command palette' }).getByRole('textbox').fill('diam');
  await page.getByRole('option', { name: /Enchanted Diamond/ }).click();
  await expect(page).toHaveURL(/\/bazaar\/ENCHANTED_DIAMOND/);
});

test('keyboard shortcut list opens with ?', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('/');
  await page.keyboard.press('Shift+?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
});

test('theme setting applies and survives a reload', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Theme').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('mobile menu opens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#main-nav')).toBeVisible();
  await page.locator('#main-nav').getByText('Bazaar').click();
  await expect(page).toHaveURL(/\/bazaar$/);
});

test('news drawer lists patch notes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('/');
  await page.getByRole('button', { name: 'News' }).click();
  await expect(page.getByRole('link', { name: 'SkyBlock 0.23.1' })).toBeVisible();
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

test('Discord sign-up: pair Minecraft, then the paired screen', async ({ page }) => {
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
  await expect(page.getByText('Signed up with Discord as newplayer')).toBeVisible();
  await expect(page).toHaveURL(/\/paired\?via=minecraft&discord=1/, { timeout: 8000 });
  await expect(page.getByRole('heading', { name: 'All paired' })).toBeVisible();
});

test('staff panel is hidden from players without the staff role', async ({ page }) => {
  await page.route('**/v1/me/staff', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"staff":false}' }));
  await page.route('**/v1/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ uuid: '0123456789abcdef0123456789abcdef', username: 'Tester', trackingEnabled: true, modLastSeenAt: null, modVersion: null, createdAt: new Date().toISOString() }) }),
  );
  await page.goto('/staff');
  await expect(page.getByText('Page not found')).toBeVisible();
  await expect(page.locator('#main-nav').getByText('Staff')).toHaveCount(0);
});
