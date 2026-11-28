import type { MoneyHistory, MoneyRange, Profile } from '@skystats/api-client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { Link, useQueryParam } from '../lib/router';
import { LineChart } from './LineChart';

const RANGES: MoneyRange[] = ['1d', '7d', '30d', '90d', '1y', 'all'];
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

export function MoneyCard({ profiles }: { profiles: Profile[] }) {
  const [profileId, setProfileId] = useState(profiles.find((p) => p.selected)?.id ?? profiles[0]?.id);
  const [range, setRange] = useQueryParam<MoneyRange>('range', RANGES, '7d');
  const [log, setLog] = useState(false);
  const [data, setData] = useState<MoneyHistory | null>(null);
  const [error, setError] = useState(false);
  const [notes, setNotes] = useState<{ t: number; label: string }[]>([]);
  useEffect(() => {
    if (profileId) api.insight.annotations(profileId).then((r) => setNotes(r.annotations.map((a) => ({ t: new Date(a.at).getTime(), label: a.text.slice(0, 24) })))).catch(() => setNotes([]));
  }, [profileId]);

  useEffect(() => {
    if (!profileId) return;
    let live = true;
    api.me
      .money(profileId, range)
      .then((d) => live && (setData(d), setError(false)))
      .catch(() => live && setError(true));
    return () => {
      live = false;
    };
  }, [profileId, range]);

  const series = useMemo(() => {
    const pts = (data?.points ?? [])
      .filter((p) => p.total !== null)
      .map((p) => ({ t: new Date(p.t).getTime(), v: p.total as number, lo: p.min ?? null, hi: p.max ?? null }));
    const band = data?.resolution === 'daily' ? pts.filter((p) => p.lo !== null && p.hi !== null).map((p) => ({ t: p.t, lo: p.lo!, hi: p.hi! })) : undefined;
    return { points: pts.map(({ t, v }) => ({ t, v })), band };
  }, [data]);

  const first = series.points[0]?.v;
  const last = series.points[series.points.length - 1]?.v;
  const change = first !== undefined && last !== undefined ? last - first : null;
  const short = range === '1d' || range === '7d';

  return (
    <section className="money money-hero" aria-label="Coins over time">
      <div className="hero-top">
        <div>
          <h2 className="hero-label">Coins over time · purse and banks</h2>
          <div className="hero-number">
            {coins(last)}
            <span className="unit">coins</span>
          </div>
          <div className={`hero-delta ${change !== null && change < 0 ? 'neg' : 'pos'}`}>
            {change === null ? '—' : `${change >= 0 ? '+' : ''}${coins(change)}`} <span className="muted">· past {range}</span>
          </div>
        </div>
        <div className="hero-controls">
          {profiles.length > 1 && (
            <select value={profileId} onChange={(e) => setProfileId(e.target.value)} aria-label="Profile">
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name ?? 'Profile'}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error ? (
        <p className="error">Couldn't load your history.</p>
      ) : (
        <LineChart
          points={series.points}
          band={series.band}
          log={log}
          markers={notes}
          formatValue={coins}
          formatTime={(t) => (short && range === '1d' ? timeFmt.format(t) : dateFmt.format(t))}
          label={`Total coins (purse and banks) over ${range}`}
        />
      )}

      <div className="hero-ranges">
        <div className="segmented" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <button key={r} className={r === range ? 'on' : ''} aria-pressed={r === range} onClick={() => setRange(r)}>
              {r.toUpperCase()}
            </button>
          ))}
        </div>
        <span className="grow" />
        <label className="switch small">
          <input type="checkbox" checked={log} onChange={(e) => setLog(e.target.checked)} />
          <span className="slider" aria-hidden />
          Log
        </label>
        <span className="muted small">Kept by your plan: {data ? (data.retentionDays === null ? 'all time' : `${data.retentionDays} days`) : '—'}</span>
      </div>

      <p className="muted small">
        Recorded by the SkyStats mod while you play. Purse, personal bank and shared bank added together.
        {data && data.tier !== 'free' && profileId && (
          <>
            {' '}
            <a href={api.insight.csvUrl(profileId)}>Download CSV</a>.
          </>
        )}
        {data?.clippedByTier && (
          <>
            {' '}
            Your plan keeps {data.retentionDays} days, so older data isn't shown. <Link href="/pricing">Compare plans</Link>.
          </>
        )}
      </p>
    </section>
  );
}
