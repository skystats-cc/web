import { useEffect, useState } from 'react';
import { SignInGate } from '../components/SignInGate';
import { Skeleton } from '../components/Skeleton';
import { coins } from '../lib/format';
import { useSession } from '../lib/session';
import { groupsApi, type BoardRow, type Group, type GroupBoard } from '../lib/social2';
import { Button, Dialog, Pills, copyText, useDone, useToast } from '../ui';

const COLOURS = ['#ff7a59', '#2bb3ff', '#8b5cf6', '#3ddc97', '#fb7185', '#ffc53d'];
const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** /groups: friend groups you make, each with a leaderboard */
export function GroupsPage() {
  const { account, loading } = useSession();
  const toast = useToast();
  const [groups, setGroups] = useState<Group[] | null | 'off'>(null);
  const [gid, setGid] = useState<string | null>(null);
  const [board, setBoard] = useState<GroupBoard>('today');
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [copied, flash] = useDone();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');

  const load = () =>
    groupsApi.list().then((r) => {
      if (!r) return setGroups('off');
      setGroups(r.groups);
      setGid((g) => g ?? r.groups[0]?.id ?? null);
    });
  useEffect(() => {
    if (account) void load();
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!gid) return;
    setRows(null);
    void groupsApi.board(gid, board).then((r) => setRows(r?.rows ?? []));
  }, [gid, board]);

  if (loading) return <main className="wrap"><Skeleton /></main>;
  if (!account) return <SignInGate title="Groups" text="Sign in to make a group with your friends." />;

  const newGroup = () => {
    setName('');
    setNaming(true);
  };
  const create = async () => {
    if (!name.trim()) return;
    setNaming(false);
    const g = await groupsApi.create(name.trim());
    if (!g) return toast('Couldn’t make the group. Try again.', { tone: 'bad' });
    toast(`Made ${g.name}`);
    setGid(g.id);
    void load();
  };

  if (groups === 'off')
    return (
      <main className="wrap grp">
        <h1 className="page-title">Groups</h1>
        <p className="muted">Groups are coming soon: make a group with friends and race on a shared leaderboard.</p>
      </main>
    );
  const list = groups ?? [];
  const g = list.find((x) => x.id === gid);
  return (
    <main className="wrap grp">
      <nav className="grp-list" aria-label="Your groups">
        <span className="scope-label">YOUR GROUPS</span>
        {groups === null && <Skeleton lines={2} />}
        {list.map((x, i) => (
          <a key={x.id} href={`#${x.id}`} className="fx-row" aria-current={x.id === gid ? 'page' : undefined} onClick={(e) => (e.preventDefault(), setGid(x.id))}>
            <span className="grp-mark" style={{ background: COLOURS[i % COLOURS.length] }}>{initials(x.name)}</span>
            <span><strong>{x.name}</strong><span className="muted small">{x.members} players</span></span>
          </a>
        ))}
        <button type="button" className="grp-new" onClick={newGroup}>+ New group</button>
      </nav>
      <section className="grp-main">
        {!g ? (
          <div className="dash-empty">
            <h1 className="page-title">Groups</h1>
            <p className="muted">Make a group, invite friends, and see who earned the most today.</p>
            <Button onClick={newGroup}>New group</Button>
          </div>
        ) : (
          <>
            <header className="grp-head">
              <div>
                <h1>{g.name}</h1>
                <span className="muted small">Private · {g.owner ? 'you own this group' : 'member'}</span>
              </div>
              {g.inviteUrl && (
                <Button variant="secondary" className={copied ? 'fx-done fx-pop' : ''} onClick={() => void copyText(g.inviteUrl!).then(flash)}>
                  {copied ? 'Copied ✓' : 'Invite'}
                </Button>
              )}
            </header>
            <Pills label="Leaderboard" value={board} onChange={setBoard} options={[{ key: 'today', label: 'Today' }, { key: 'week', label: 'This week' }, { key: 'networth', label: 'Net worth' }]} />
            <Board rows={rows} />
            <span className="muted small">Only members who turned on leaderboards appear.</span>
          </>
        )}
      </section>
      <Dialog
        open={naming}
        onClose={() => setNaming(false)}
        title="New group"
        actions={<><Button variant="secondary" onClick={() => setNaming(false)}>Cancel</Button><Button disabled={!name.trim()} onClick={() => void create()}>Make group</Button></>}
      >
        <label className="ui-field">
          Name
          <input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void create()} placeholder="Grind Squad" />
        </label>
      </Dialog>
    </main>
  );
}

export function Board({ rows }: { rows: BoardRow[] | null }) {
  if (rows === null) return <Skeleton lines={5} />;
  if (!rows.length) return <p className="muted small">Nobody on the board yet.</p>;
  return (
    <ol className="grp-board" aria-label="Leaderboard">
      {rows.map((r, i) => (
        <li key={r.uuid} className={r.isYou ? 'you' : ''}>
          <span className={`grp-rank ${i === 0 ? 'first' : ''}`}>{i + 1}</span>
          <img src={`https://mc-heads.net/avatar/${r.uuid}/32`} alt="" width={32} height={32} className={r.tracked === false ? 'off' : ''} />
          <span className="coop-who"><strong>{r.username}{r.isYou ? ' (you)' : ''}</strong><span className="muted small">{r.role ?? r.method ?? ''}</span></span>
          <span className="mono grp-val">{r.value === null ? '—' : coins(r.value)}</span>
        </li>
      ))}
    </ol>
  );
}
