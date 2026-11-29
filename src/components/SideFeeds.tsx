import type { NewsItem } from '@skystats/api-client';
import { useEffect, useState } from 'react';
import { CHANGELOG } from '../content/changelog';
import { api } from '../lib/api';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const fmt = (iso: string) => dateFmt.format(new Date(iso));

/** What changed on SkyStats (hand-written, src/content/changelog.ts) */
export function ChangelogCard({ limit = 4 }: { limit?: number }) {
  return (
    <section className="card feed" aria-labelledby="changelog-h">
      <h2 id="changelog-h">Changelog</h2>
      <ol className="feed-list">
        {CHANGELOG.slice(0, limit).map((e) => (
          <li key={e.date + e.title}>
            <time dateTime={e.date}>{fmt(e.date)}</time>
            <strong>{e.title}</strong>
            {e.items && (
              <ul>
                {e.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** SkyBlock patch notes from the Hypixel forums (the server reads the RSS feed) */
export function SkyblockUpdatesCard({ limit = 6 }: { limit?: number }) {
  const [news, setNews] = useState<NewsItem[] | null>(null);
  useEffect(() => {
    api.news().then((r) => setNews(r.news)).catch(() => setNews([]));
  }, []);
  return (
    <section className="card feed" aria-labelledby="sb-news-h">
      <h2 id="sb-news-h">SkyBlock updates</h2>
      {news === null ? (
        <p className="muted small">Loading…</p>
      ) : news.length === 0 ? (
        <p className="muted small">No patch notes yet.</p>
      ) : (
        <ol className="feed-list">
          {news.slice(0, limit).map((n) => (
            <li key={n.id}>
              {n.publishedAt && <time dateTime={n.publishedAt}>{fmt(n.publishedAt)}</time>}
              <a href={n.id} target="_blank" rel="noopener noreferrer">
                {n.title}
              </a>
            </li>
          ))}
        </ol>
      )}
      <p className="muted tiny-note">From the Hypixel forums. SkyStats isn&rsquo;t affiliated with Hypixel.</p>
    </section>
  );
}
