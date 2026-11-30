import { lazy, Suspense } from 'react';
import { AnnouncementBar } from './components/AnnouncementBar';
import { Footer } from './components/Footer';
import { Shell } from './components/Shell';
import { PageSkeleton } from './components/Skeleton';
import { AccountThemeProvider } from './lib/accountTheme';
import { onStatusHost } from './lib/links';
import { PrefsProvider } from './lib/prefs';
import { usePath } from './lib/router';
import { SessionProvider } from './lib/session';
import { ToastProvider } from './ui';
import { HomePage } from './pages/HomePage';

// Pages load on demand (code splitting); the home page is in the main bundle
const DownloadPage = lazy(() => import('./pages/DownloadPage').then((m) => ({ default: m.DownloadPage })));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage })));
const StatusPage = lazy(() => import('./pages/StatusPage').then((m) => ({ default: m.StatusPage })));
const LinkPage = lazy(() => import('./pages/LinkPage').then((m) => ({ default: m.LinkPage })));
const PairedPage = lazy(() => import('./pages/PairedPage').then((m) => ({ default: m.PairedPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const UpgradePage = lazy(() => import('./pages/UpgradePage').then((m) => ({ default: m.UpgradePage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const CoopPage = lazy(() => import('./pages/CoopPage').then((m) => ({ default: m.CoopPage })));
const GroupsPage = lazy(() => import('./pages/GroupsPage').then((m) => ({ default: m.GroupsPage })));
const GuildPage = lazy(() => import('./pages/GuildPage').then((m) => ({ default: m.GuildPage })));
const LegalPage = lazy(() => import('./pages/legal/LegalPage').then((m) => ({ default: m.LegalPage })));

export function App() {
  const path = usePath();
  // status.skystats.cc (or /status locally): the shared sidebar with Status active, and the page's own header instead of the top bar
  if (onStatusHost() || path === '/status') {
    return (
      <PrefsProvider>
        <SessionProvider>
          <AccountThemeProvider>
            <a className="skip-link" href="#content">Skip to content</a>
            <Shell topbar={false}>
              <Suspense fallback={null}>
                <StatusPage />
              </Suspense>
            </Shell>
          </AccountThemeProvider>
        </SessionProvider>
      </PrefsProvider>
    );
  }
  // Old legal links go to the new pages
  const LEGACY: Record<string, string> = { '/terms': '/legal/terms-of-use', '/privacy': '/legal/privacy-notice', '/cookies': '/legal/cookies', '/legal': '/legal/terms-of-use' };
  if (LEGACY[path]) {
    window.history.replaceState(null, '', LEGACY[path]);
    return <App />;
  }
  // Legal pages stand alone: their own file list and jump list, no app sidebar
  if (path.startsWith('/legal/')) {
    return (
      <PrefsProvider>
        <Suspense fallback={null}>
          <LegalPage slug={path.slice('/legal/'.length)} />
        </Suspense>
      </PrefsProvider>
    );
  }
  // /link is its own focused page: just the code, no sidebar
  if (path === '/link') {
    return (
      <PrefsProvider>
        <SessionProvider>
          <AccountThemeProvider>
            <Suspense fallback={null}>
              <LinkPage />
            </Suspense>
          </AccountThemeProvider>
        </SessionProvider>
      </PrefsProvider>
    );
  }
  return <Site path={path} />;
}

function Site({ path }: { path: string }) {
  // Every other path shows the home page, including /me, where the server sends a successful Discord sign-in.
  let page;
  if (path === '/download') page = <DownloadPage />;
  else if (path === '/paired') page = <PairedPage />;
  else if (path === '/settings') page = <SettingsPage />;
  // Not /admin: the website's Caddy blocks /admin* so the API's admin routes never leak through it
  else if (path === '/profile') page = <ProfilePage />;
  else if (path === '/staff') page = <AdminPage />;
  else if (path === '/upgrade') page = <UpgradePage />;
  else if (path === '/dashboard') page = <DashboardPage />;
  else if (path === '/coop') page = <CoopPage />;
  else if (path === '/groups') page = <GroupsPage />;
  else if (path === '/guild') page = <GuildPage />;
  // Public profiles; the server's Caddy sends link-preview bots for /p/* to the share-card page
  else if (/^\/p\/[A-Za-z0-9_-]{1,24}$/.test(path)) page = <PublicProfilePage name={decodeURIComponent(path.slice(3))} />;
  else page = <HomePage />;

  return (
    <PrefsProvider>
      <SessionProvider>
        <AccountThemeProvider>
        <ToastProvider>
        <a className="skip-link" href="#content">Skip to content</a>
        <Shell>
          <AnnouncementBar />
          <div id="content">
            <Suspense fallback={<PageSkeleton />}>{page}</Suspense>
          </div>
          {/* Not on the staff area (board "Footer (shared)") */}
          {path !== '/staff' && <Footer />}
        </Shell>
        </ToastProvider>
        </AccountThemeProvider>
      </SessionProvider>
    </PrefsProvider>
  );
}
