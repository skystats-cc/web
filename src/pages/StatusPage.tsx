import type { HypixelStatus } from '@skystats/api-client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { BANNER, overall, skystatsRows, type ComponentRow } from '../lib/selfStatus';
import { latencyStats, sparkPath } from '../lib/latency';
import { onStatusHost } from '../lib/links';
import { StatusDot, type Tone } from '../ui';
import { componentTone, humanize } from '../lib/status';

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

const REFRESH_MS = 60_000;
const SAMPLE_MS = 10_000;
const MAX_SAMPLES = 60; // 10 minutes

/** Round trip to the public API from this browser, or null if it failed */
async function timeApi(): Promise<number | null> {
  const start = performance.now();
  try {
    const res = await fetch('/v1/api/status', { cache: 'no-store' });
    if (!res.ok) return null;
    await res.arrayBuffer();
    return Math.round(performance.now() - start);
  } catch {
    return null;
  }
}

function ResponseTime({ samples }: { samples: number[] }) {
  const s = latencyStats(samples);
  const W = 600;
  const H = 60;
  return (
    <section className="sp-group sp-metric" aria-label="Public API response time">
      <h2>
        Public API response time
        <span className="sp-metric-now">{s ? `${s.last} ms` : '…'}</span>
      </h2>
      <div className="sp-metric-body">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="sp-spark" role="img" aria-label={s ? `Last ${samples.length} checks, average ${s.avg} ms` : 'Measuring'}>
          {samples.length > 1 && <path d={`${sparkPath(samples, W, H)} L${W},${H} L0,${H} Z`} className="sp-spark-area" />}
          {samples.length > 1 && <path d={sparkPath(samples, W, H)} className="sp-spark-line" vectorEffect="non-scaling-stroke" />}
        </svg>
        <p className="muted small">
          {s ? `Average ${s.avg} ms · p95 ${s.p95} ms · fastest ${s.min} ms, ` : ''}measured from your browser every 10 seconds while this page is open.
        </p>
      </div>
    </section>
  );
}

async function ok(path: string): Promise<boolean> {
  try {
    const res = await fetch(path, { cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

function Group({ title, rows }: { title: string; rows: ComponentRow[] }) {
  return (
    <section className="sp-group" aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.name}>
            <span className="sp-name">
              {r.name}
              {r.description && <span className="sp-desc">{r.description}</span>}
            </span>
            <span className={`sp-state tone-${componentTone(r.status)}`}>
              <StatusDot tone={componentTone(r.status) as Tone} />
              {r.status === 'unknown' ? 'Unknown' : humanize(r.status).replace(/^./, (c) => c.toUpperCase())}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * status.skystats.cc (and /status locally): SkyStats' own components, Hypixel's components and any
 * open Hypixel incidents, in the familiar status-page layout. Standalone, without the site's sidebar.
 */
export function StatusPage() {
  const [apiUp, setApiUp] = useState<boolean | null>(null);
  const [dbUp, setDbUp] = useState<boolean | null>(null);
  const [hypixel, setHypixel] = useState<HypixelStatus | null>(null);
  const [hypixelFailed, setHypixelFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [samples, setSamples] = useState<number[]>([]);

  useEffect(() => {
    const sample = async () => {
      if (document.visibilityState !== 'visible') return;
      const ms = await timeApi();
      if (ms !== null) setSamples((s) => [...s, ms].slice(-MAX_SAMPLES));
    };
    void sample();
    const t = setInterval(() => void sample(), SAMPLE_MS);
    return () => clearInterval(t);
  }, []);

  const check = useCallback(async () => {
    const [a, d] = await Promise.all([ok('/healthz'), ok('/readyz')]);
    setApiUp(a);
    setDbUp(d);
    try {
      setHypixel(await api.status());
      setHypixelFailed(false);
    } catch {
      setHypixelFailed(true);
    }
    setCheckedAt(new Date());
  }, []);

  useEffect(() => {
    void check();
    const t = setInterval(() => document.visibilityState === 'visible' && void check(), REFRESH_MS);
    return () => clearInterval(t);
  }, [check]);

  useEffect(() => {
    document.title = 'SkyStats Status';
  }, []);

  const home = onStatusHost() ? 'https://skystats.cc' : '/';
  const ours = skystatsRows({ api: apiUp, db: dbUp, hypixel, hypixelFailed });
  const state = checkedAt ? overall(ours) : 'unknown';
  const hypixelRows: ComponentRow[] = hypixel?.components.map((c) => ({ name: c.name, status: c.status })) ?? [];

  return (
    <div className="statuspage">
      <header className="sp-header">
        <a href={home} className="sp-brand">
          <img src="/favicon.svg" alt="" width={26} height={26} />
          <span>SkyStats</span>
          <span className="sp-brand-sub">Status</span>
        </a>
      </header>

      <main className="sp-main">
        <div className={`sp-banner sp-${state}`} role="status">
          {BANNER[state]}
        </div>

        <Group title="SkyStats" rows={ours} />
        <ResponseTime samples={samples} />
        {hypixelRows.length > 0 ? (
          <Group title="Hypixel" rows={hypixelRows} />
        ) : (
          hypixelFailed && <p className="muted small">Hypixel&rsquo;s status isn&rsquo;t available while the SkyStats API is down.</p>
        )}

        <section className="sp-incidents" aria-labelledby="sp-inc-h">
          <h2 id="sp-inc-h">Incidents</h2>
          {hypixel && hypixel.incidents.length > 0 ? (
            <ul>
              {hypixel.incidents.map((i) => (
                <li key={i.name}>
                  <strong>{i.url ? <a href={i.url} target="_blank" rel="noreferrer">{i.name}</a> : i.name}</strong>
                  <span className="muted small">Hypixel · {humanize(i.status)}{i.impact ? ` · ${i.impact} impact` : ''}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No incidents reported.</p>
          )}
        </section>

        <p className="sp-foot muted small">
          {checkedAt ? `Last checked ${timeFmt.format(checkedAt)}, refreshes every minute.` : 'Checking…'} Hypixel data from{' '}
          <a href="https://status.hypixel.net" target="_blank" rel="noreferrer">status.hypixel.net</a>. ·{' '}
          <a href={home}>skystats.cc</a>
        </p>
      </main>
    </div>
  );
}
