// Endpoints added with the site rebuild (groups, guild, longer gifts, Discord disconnect-all) that the
// generated API client doesn't have yet. Every call resolves to null on failure, so pages degrade quietly.
const BASE = import.meta.env.VITE_API_URL ?? '';

async function call<T>(method: string, path: string, body?: unknown): Promise<T | null> {
  return (await callResult<T>(method, path, body)).data;
}

/** Same as call, but keeps the server's error code (for "you need Max", "group full" and so on) */
export async function callResult<T>(method: string, path: string, body?: unknown): Promise<{ data: T | null; error: string | null; message: string | null }> {
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const e = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
      return { data: null, error: e?.error ?? 'error', message: e?.message ?? null };
    }
    return { data: res.status === 204 ? ({} as T) : ((await res.json()) as T), error: null, message: null };
  } catch {
    return { data: null, error: 'network', message: null };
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

export interface ComparePoint {
  day: string;
  gain: number;
}
export interface Compare {
  days: number;
  you: { uuid: string; username: string | null; points: ComparePoint[] };
  them: { uuid: string; username: string | null; points: ComparePoint[] };
}

export const groupsApi = {
  list: () => call<{ groups: Group[] }>('GET', '/v1/groups'),
  create: (name: string) => call<Group>('POST', '/v1/groups', { name }),
  join: (code: string) => callResult<{ id: string; name: string; joined: boolean }>('POST', '/v1/groups/join', { code }),
  leave: (id: string) => call<object>('DELETE', `/v1/groups/${id}/members/me`),
  remove: (id: string) => call<object>('DELETE', `/v1/groups/${id}`),
  resetInvite: (id: string) => call<Group>('PATCH', `/v1/groups/${id}`, { resetInvite: true }),
  board: (id: string, board: GroupBoard) => call<{ rows: BoardRow[] }>('GET', `/v1/groups/${id}/leaderboard?board=${board}`),
  compare: (id: string, uuid: string, days: 7 | 30 | 365) => call<Compare>('GET', `/v1/groups/${id}/compare/${uuid}?days=${days}`),
};

export const billingApi = {
  /** Gift: 1, 3 or 12 months. `to` is a Minecraft name; the code is also sent to them if they're on SkyStats. */
  gift: (tier: 'pro' | 'max', months: 1 | 3 | 12, to?: string) => call<{ url: string }>('POST', '/v1/billing/gift', { tier, months, ...(to ? { to } : {}) }),
};

export const discordApi = {
  /** Disconnect Discord from every Minecraft account on it */
  unlinkAll: () => call<object>('DELETE', '/v1/me/discord?all=true'),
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
