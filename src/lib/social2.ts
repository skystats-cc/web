// Groups and guilds aren't in the generated API client yet. These are the shapes the pages expect;
// until the server has the routes, every call resolves to null and the pages show "not live yet".
const BASE = import.meta.env.VITE_API_URL ?? '';

async function call<T>(method: string, path: string, body?: unknown): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    return res.status === 204 ? ({} as T) : ((await res.json()) as T);
  } catch {
    return null;
  }
}

export interface Group {
  id: string;
  name: string;
  members: number;
  owner: boolean;
  inviteUrl: string | null;
}
export interface BoardRow {
  uuid: string;
  username: string;
  value: number | null;
  method: string | null;
  isYou: boolean;
  role?: string;
  tracked?: boolean;
}
export type GroupBoard = 'today' | 'week' | 'networth';

export const groupsApi = {
  list: () => call<{ groups: Group[] }>('GET', '/v1/groups'),
  create: (name: string) => call<Group>('POST', '/v1/groups', { name }),
  board: (id: string, board: GroupBoard) => call<{ rows: BoardRow[] }>('GET', `/v1/groups/${id}/leaderboard?board=${board}`),
};

export interface Guild {
  id: string;
  tag: string | null;
  name: string;
  guildMaster: string;
  members: number;
  tracked: number;
  /** How the dashboard is unlocked */
  state: 'max' | 'lifetime' | 'locked';
  unlockedBy: string | null;
  youAreGuildMaster: boolean;
  inviteUrl: string | null;
  earned: number | null;
  topMethod: string | null;
  activeToday: number;
  rows: BoardRow[];
}

export const guildApi = {
  mine: (days: number) => call<Guild>('GET', `/v1/me/guild?days=${days}`),
  unlockCheckout: (guildId: string) => call<{ url: string }>('POST', '/v1/billing/guild-unlock', { guildId }),
};
