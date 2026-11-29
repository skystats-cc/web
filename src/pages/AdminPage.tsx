import { useEffect, useState } from 'react';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Notice, PageHeader } from '../ui';
import { Dashboard } from './admin/Dashboard';
import { Players } from './admin/Players';
import { Releases } from './admin/Releases';

const TABS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'players', label: 'Players and plans' },
  { key: 'releases', label: 'Mod releases' },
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
      <PageHeader title="Admin" lede="Server health, players and plans, and mod releases. Every action here is logged." />
      {loading ? null : !account ? (
        <Notice>Sign in to use the admin area.</Notice>
      ) : !staff ? (
        <Notice>Checking staff access… If this stays, your Discord account doesn’t have the staff role.</Notice>
      ) : (
        <>
          <div className="adm-tabs" role="tablist" aria-label="Admin sections">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'on' : ''} onClick={() => pick(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel">{tab === 'dashboard' ? <Dashboard /> : tab === 'players' ? <Players /> : <Releases />}</div>
        </>
      )}
    </main>
  );
}
