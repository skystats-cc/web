import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { navigate } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Icon } from './Icon';
import { ICONS, NAV } from './nav';

interface Entry {
  key: string;
  label: string;
  hint: string;
  icon: string;
  run: () => void | Promise<void>;
}

/**
 * Ctrl K / ⌘K "Jump to…": pages, the Minecraft accounts on your Discord (switch in one go) and your
 * SkyBlock co-ops. Groups and guilds join the list once the server lists them.
 */
export function QuickSwitcher({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { account, reload } = useSession();
  const staff = useIsStaff();
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [accounts, setAccounts] = useState<{ uuid: string; username: string | null; current: boolean }[]>([]);
  const [coops, setCoops] = useState<{ id: string; name: string | null }[]>([]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      setQ('');
      setSel(0);
      setTimeout(() => input.current?.focus(), 0);
    }
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open || !account) return;
    api.discord.accounts().then((r) => setAccounts(r.accounts)).catch(() => setAccounts([]));
    api.me.profiles().then((r) => setCoops(r.profiles.filter((p) => p.coop).map((p) => ({ id: p.id, name: p.name })))).catch(() => setCoops([]));
  }, [open, account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  const entries = useMemo<Entry[]>(() => {
    const pages: Entry[] = NAV.flatMap((s) => s.items)
      .filter((i) => account || !i.auth)
      .map((i) => ({ key: i.href, label: i.label, hint: 'Page', icon: i.icon, run: () => navigate(i.href) }));
    if (account) pages.push({ key: '/settings', label: 'Settings', hint: 'Page', icon: ICONS.settings, run: () => navigate('/settings') });
    if (staff) pages.push({ key: '/staff', label: 'Admin', hint: 'Page', icon: ICONS.guild, run: () => navigate('/staff') });
    const accts: Entry[] = accounts.map((a) => ({
      key: `acct:${a.uuid}`,
      label: a.username ?? a.uuid.slice(0, 8),
      hint: a.current ? 'Playing as' : 'Switch account',
      icon: ICONS.user,
      run: async () => {
        if (a.current) return;
        await api.discord.switchTo(a.uuid);
        await reload();
      },
    }));
    const co: Entry[] = coops.map((c) => ({ key: `coop:${c.id}`, label: c.name ?? 'Co-op', hint: 'Co-op', icon: ICONS.coop, run: () => navigate(`/coop?profile=${c.id}`) }));
    const all = [...pages, ...accts, ...co];
    const needle = q.trim().toLowerCase();
    return needle ? all.filter((e) => `${e.label} ${e.hint}`.toLowerCase().includes(needle)) : all;
  }, [account, staff, accounts, coops, q, reload]);

  const pick = async (e: Entry | undefined) => {
    if (!e) return;
    onClose();
    await e.run();
  };

  return (
    <dialog
      ref={ref}
      className="ui-dialog qs"
      aria-label="Jump to"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <div className="ui-dialog-box qs-box">
          <label className="qs-search">
            <Icon d={ICONS.search} />
            <input
              ref={input}
              value={q}
              placeholder="Jump to a page, account or co-op…"
              aria-label="Search"
              aria-controls="qs-list"
              aria-activedescendant={entries[sel] ? `qs-${sel}` : undefined}
              onChange={(e) => {
                setQ(e.target.value);
                setSel(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') (e.preventDefault(), setSel((s) => Math.min(s + 1, entries.length - 1)));
                else if (e.key === 'ArrowUp') (e.preventDefault(), setSel((s) => Math.max(s - 1, 0)));
                else if (e.key === 'Enter') (e.preventDefault(), void pick(entries[sel]));
              }}
            />
            <kbd>Esc</kbd>
          </label>
          <ul id="qs-list" role="listbox" className="qs-list">
            {entries.map((e, i) => (
              <li key={e.key} id={`qs-${i}`} role="option" aria-selected={i === sel} className={i === sel ? 'on' : ''} onMouseMove={() => setSel(i)} onClick={() => void pick(e)}>
                <Icon d={e.icon} />
                <span className="grow">{e.label}</span>
                <span className="muted small">{e.hint}</span>
              </li>
            ))}
            {entries.length === 0 && <li className="qs-empty muted">Nothing matches “{q}”</li>}
          </ul>
        </div>
      )}
    </dialog>
  );
}
