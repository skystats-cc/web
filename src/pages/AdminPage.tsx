import { useEffect, useState } from 'react';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Notice } from '../ui';
import { Dashboard } from './admin/Dashboard';
import { Players } from './admin/Players';
import { Releases } from './admin/Releases';

const TABS = [
  { key: 'dashboard', label: 'Overview' },
  { key: 'players', label: 'Players' },
  { key: 'releases', label: 'Releases' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

/** Staff only: server dashboard and giving players Pro or Max. The server checks the staff role on every call. */
export function AdminPage() {
  const { account, loading } = useSession();
  const staff = useIsStaff();
  const [tab, setTab] = useState<TabKey>(() => (window.location.hash === '#players' ? 'players' : window.location.hash === '#releases' ? 'releases' : 'dashboard'));
  useEffect(() => {
    document.title = 'Admin · SkyStats';
  }, []);
  const pick = (k: TabKey) => {
    setTab(k);
    history.replaceState(null, '', k === 'dashboard' ? window.location.pathname : `#${k}`);
  };

  return (
    <main className="wrap adm">
      <header className="adm-top">
        <div>
          <span className="adm-kicker">STAFF ONLY</span>
          <h1>Staff</h1>
        </div>
        {staff && account && (
          <div className="ui-pills" role="tablist" aria-label="Staff sections">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} aria-pressed={tab === t.key} onClick={() => pick(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </header>
      {loading ? null : !account ? (
        <Notice>Sign in to use the staff area.</Notice>
      ) : !staff ? (
        <Notice>Checking staff access… If this stays, your Discord account doesn’t have the staff role.</Notice>
      ) : (
        <div role="tabpanel">{tab === 'dashboard' ? <Dashboard /> : tab === 'players' ? <Players /> : <Releases />}</div>
      )}
    </main>
  );
}
