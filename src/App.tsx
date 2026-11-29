import { lazy, Suspense } from 'react';
import { AnnouncementBar } from './components/AnnouncementBar';
import { Footer } from './components/Footer';
import { Shell } from './components/Shell';
import { PageSkeleton } from './components/Skeleton';
import { api } from './lib/api';
import { AccountThemeProvider } from './lib/accountTheme';
import { onStatusHost } from './lib/links';
import { PrefsProvider } from './lib/prefs';
import { usePath } from './lib/router';
import { SessionProvider } from './lib/session';
import { usePoll } from './lib/usePoll';
import { HomePage } from './pages/HomePage';

// Pages load on demand (code splitting); the home page is in the main bundle
const DownloadPage = lazy(() => import('./pages/DownloadPage').then((m) => ({ default: m.DownloadPage })));
const StatusPage = lazy(() => import('./pages/StatusPage').then((m) => ({ default: m.StatusPage })));
const LinkPage = lazy(() => import('./pages/LinkPage').then((m) => ({ default: m.LinkPage })));
const PairedPage = lazy(() => import('./pages/PairedPage').then((m) => ({ default: m.PairedPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const PrivacyNotice = lazy(() => import('./pages/legal/PrivacyNotice').then((m) => ({ default: m.PrivacyNotice })));
const Terms = lazy(() => import('./pages/legal/Terms').then((m) => ({ default: m.Terms })));

export function App() {
  const path = usePath();
  // status.skystats.cc (or /status) is a standalone page without the site frame
  if (onStatusHost() || path === '/status') {
    return (
      <PrefsProvider>
        <Suspense fallback={null}>
          <StatusPage />
        </Suspense>
      </PrefsProvider>
    );
  }
  return <Site path={path} />;
}

function Site({ path }: { path: string }) {
  // One status poll shared by the top bar
  const status = usePoll(() => api.status(), 60_000);

  // Every other path shows the home page, including /me, where the server sends a successful Discord sign-in.
  let page;
  if (path === '/download') page = <DownloadPage />;
  else if (path === '/link') page = <LinkPage />;
  else if (path === '/paired') page = <PairedPage />;
  else if (path === '/settings') page = <SettingsPage />;
  // Not /admin: the website's Caddy blocks /admin* so the API's admin routes never leak through it
  else if (path === '/staff') page = <AdminPage />;
  else if (path === '/privacy' || path === '/cookies') page = <PrivacyNotice />;
  else if (path === '/terms') page = <Terms />;
  else page = <HomePage />;

  return (
    <PrefsProvider>
      <SessionProvider>
        <AccountThemeProvider>
        <a className="skip-link" href="#content">Skip to content</a>
        <Shell status={status}>
          <AnnouncementBar />
          <div id="content">
            <Suspense fallback={<PageSkeleton />}>{page}</Suspense>
          </div>
          <Footer />
        </Shell>
        </AccountThemeProvider>
      </SessionProvider>
    </PrefsProvider>
  );
}
