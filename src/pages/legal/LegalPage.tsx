import { useEffect } from 'react';
import { LEGAL } from '../../lib/legal';
import { Footer } from '../../components/Footer';
import { Link } from '../../lib/router';
import { JumpList } from '../../ui';
import { DOCS } from './docs';

/**
 * /legal/*: JetBrains Mono, a file-list of the four documents and a sticky "On this page" list.
 * The jump list uses the shared JumpList (35% line, last item wins at the bottom), so it works at any zoom.
 */
export function LegalPage({ slug }: { slug: string }) {
  const doc = DOCS.find((d) => d.slug === slug) ?? DOCS[0]!;
  useEffect(() => {
    document.title = `${doc.title} · SkyStats`;
  }, [doc.title]);
  const items = doc.sections.map((s, i) => ({ id: s.id, label: `${String(i + 1).padStart(2, '0')} ${s.toc}` }));
  return (
    <div className="legal2">
      <aside className="lg-side">
        <Link href="/" className="lg-home">← skystats.cc</Link>
        <span className="lg-label">// LEGAL</span>
        <nav aria-label="Legal" className="lg-files">
          {DOCS.map((d) => (
            <Link key={d.slug} href={`/legal/${d.slug}`} aria-current={d.slug === doc.slug ? 'page' : undefined}>
              <span aria-hidden>{d.slug === doc.slug ? '>' : ' '}</span> {d.slug}
            </Link>
          ))}
        </nav>
        <span className="lg-label">// ON THIS PAGE</span>
        <JumpList key={doc.slug} items={items} label="On this page" />
        <div className="lg-ver">{LEGAL.version} · updated {LEGAL.lastUpdated}</div>
      </aside>
      <main id="content" className="lg-main">
        <article>
          <header className="lg-head">
            <span className="muted">skystats.cc/legal/{doc.slug}</span>
            <h1>{doc.title}</h1>
            <span className="muted">{doc.lede}</span>
          </header>
          <section aria-label="Summary" className="lg-summary">{doc.summary}</section>
          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="lg-section" aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}><span>{String(i + 1).padStart(2, '0')}</span> {s.title}</h2>
              {s.body}
            </section>
          ))}
          {doc.footer && <footer className="lg-foot muted">{doc.footer}</footer>}
        </article>
        <Footer />
      </main>
    </div>
  );
}
