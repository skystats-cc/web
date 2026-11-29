import { useEffect, useState } from 'react';
import { api } from './api';
import { useSession } from './session';

/** Whether to show the admin area. The server still checks the Discord staff role on every staff call. */
export function useIsStaff() {
  const { account } = useSession();
  const [staff, setStaff] = useState(false);
  useEffect(() => {
    if (!account) return setStaff(false);
    let alive = true;
    api.staff
      .me()
      .then((r) => alive && setStaff(r?.staff === true))
      .catch(() => alive && setStaff(false));
    return () => {
      alive = false;
    };
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  return staff;
}

export type Tier = 'free' | 'pro' | 'max';

export const gb = (b: number | string) => `${(Number(b) / 1e9).toFixed(Number(b) >= 1e10 ? 0 : 1)} GB`;
export const mb = (b: number | string) => `${Math.round(Number(b) / 1e6).toLocaleString('en-GB')} MB`;
export const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export function duration(s: number) {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}
export type Level = 'good' | 'warn' | 'bad';
export const level = (v: number, warn: number, bad: number): Level => (v >= bad ? 'bad' : v >= warn ? 'warn' : 'good');
