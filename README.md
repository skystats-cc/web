# skystats web

The skystats.cc website: the home page (changelog and SkyBlock updates on the right), **/download** (mod jars from the latest GitHub release of `skystats-cc/mod`), the status page (served on **status.skystats.cc**, or `/status` locally), sign-in (**Link Minecraft** or **Continue with Discord**), settings and the legal pages. Feature pages are being rebuilt; older versions are in git history.

- Build pages from the UI kit in `src/ui` (`Button`, `Card`, `Badge`, `PageHeader`, `List`…), not raw class names. Components read colours only from CSS variables (`--accent`, `--accent-2`, `--accent-gradient`, `--on-accent`), so `<ThemeScope theme={…}>` restyles everything inside it, like a Discord profile theme. `AccountThemeProvider` applies a Pro/Max account's theme site-wide (stored on the device until the server stores themes).
- Changelog entries live in `src/content/changelog.ts`.
- Modrinth and CurseForge buttons appear once their URLs are set in `src/lib/links.ts`.
- status.skystats.cc needs a Cloudflare tunnel hostname pointing at this container; Caddy already serves every host.

**Stack:** Vite · React 19 · TypeScript · `@skystats/api-client` (typed client from `api-spec`) · Caddy (production)

## Dev

```bash
npm install
npm run dev        # http://localhost:5173
```

Run the server locally too (`npm run dev:api` in `server`). Vite forwards `/v1`, `/healthz`, `/readyz` to `http://localhost:3000`. Override with `VITE_API_PROXY=http://other-host:3000 npm run dev`.

## Linking Minecraft

`/link` asks the API for a pairing code and shows `/skystats link ABCD-EFGH` with a Copy button. The player pastes it in game and clicks **[Confirm]**; the mod proves their identity through Mojang and claims the code. The page polls every 2s and receives an HttpOnly session cookie when it's claimed.

## How it talks to the API

The app always calls the API **same-origin** (`/v1/...`). In dev Vite proxies it; in production the image's Caddy proxies it to `API_UPSTREAM` (default `api:3000`, the compose service). That means no CORS setup and no API URL baked into the build. `/admin*` returns 404 here, so admin routes never leak through the website.

## Production

`docker build .` produces a Caddy image with the built site in `/srv`. CI pushes `ghcr.io/skystats-cc/web` on merge to `main`; the `infra` repo runs it behind the Cloudflare Tunnel.

## Layout

```
src/
  App.tsx              layout + routes (/, /link, /paired, /settings, /privacy, /terms; anything else shows home)
  pages/               HomePage, LinkPage (pairing code + Discord), PairedPage, SettingsPage, legal/
  components/          Shell (sidebar + top bar), Footer, AnnouncementBar, StatusCard, PingCard, Skeleton
  lib/api.ts           the API client (cookie session, same-origin)
  lib/session.tsx      who's signed in (asks /v1/me; the cookie itself is HttpOnly)
  lib/router.tsx       tiny client-side router
  lib/usePoll.ts       polling hook (pauses when the tab is hidden)
  lib/status.ts, format.ts   helpers (+ tests)
```
