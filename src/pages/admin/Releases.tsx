import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { Badge, Button, Card, ConfirmDialog, Notice, Segmented } from '../../ui';
import { mb } from '../../lib/staff';

const size = (b: number) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : mb(b));

interface Build {
  id: string;
  version: string;
  minecraftVersion: string;
  channel: 'release' | 'beta';
  filename: string;
  sizeBytes: number;
  sha256: string;
  notes: string | null;
  downloads: number;
  createdAt: string;
  url: string;
}

const base = import.meta.env.VITE_API_URL ?? '';

/** "skystats-1.2.3+26.2.jar" -> { version: '1.2.3', minecraft: '26.2' } */
export function parseJarName(name: string): { version?: string; minecraft?: string } {
  const m = /^(?:.*?[-_])?(\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.]+)?)\+(\d+\.\d+(?:\.\d+)?)\.jar$/.exec(name);
  return m ? { version: m[1], minecraft: m[2] } : {};
}

const splitVersions = (s: string) => [...new Set(s.split(/[\s,]+/).map((v) => v.trim()).filter(Boolean))];

function put(url: string, file: File, onProgress: (f: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.withCredentials = true;
    x.setRequestHeader('content-type', 'application/java-archive');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolve();
      let msg = `Upload failed (${x.status})`;
      try {
        msg = (JSON.parse(x.responseText) as { message?: string }).message ?? msg;
      } catch {
        /* keep the default */
      }
      reject(new Error(msg));
    };
    x.onerror = () => reject(new Error('Network error while uploading'));
    x.send(file);
  });
}

/** Staff: upload jars like on Modrinth. One file can be published for several Minecraft versions at once. */
export function Releases() {
  const [builds, setBuilds] = useState<Build[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState('');
  const [mcText, setMcText] = useState('');
  const [channel, setChannel] = useState<'release' | 'beta'>('release');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const [removing, setRemoving] = useState<Build | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${base}/v1/mod/builds`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setBuilds(((await res.json()) as { builds: Build[] }).builds);
    } catch {
      setError("Couldn't load the uploaded builds.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const choose = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setError(null);
    const p = parseJarName(f.name);
    if (p.version && !version) setVersion(p.version);
    if (p.minecraft && !mcText) setMcText(p.minecraft);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    choose(e.dataTransfer.files[0]);
  };

  const mcs = splitVersions(mcText);
  const ready = Boolean(file && version.trim() && mcs.length > 0 && busy === null);

  const publish = async () => {
    if (!file || !ready) return;
    setError(null);
    setDone(null);
    try {
      for (let i = 0; i < mcs.length; i++) {
        setBusy(i / mcs.length);
        const q = new URLSearchParams({ version: version.trim(), minecraft: mcs[i]!, channel, filename: file.name });
        if (notes.trim()) q.set('notes', notes.trim());
        await put(`${base}/v1/staff/mod/builds?${q}`, file, (f) => setBusy((i + f) / mcs.length));
      }
      setDone(`Published ${version.trim()} for Minecraft ${mcs.join(', ')}.`);
      setFile(null);
      setVersion('');
      setMcText('');
      setNotes('');
      if (input.current) input.current.value = '';
      await load();
    } catch (e) {
      setError((e as Error).message);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const remove = async (b: Build) => {
    const res = await fetch(`${base}/v1/staff/mod/builds/${b.id}`, { method: 'DELETE', credentials: 'include' });
    if (!res.ok) throw new Error("Couldn't delete that build.");
    await load();
  };

  // Group by mod version, newest first
  const groups = new Map<string, Build[]>();
  for (const b of builds ?? []) groups.set(b.version, [...(groups.get(b.version) ?? []), b]);

  return (
    <div className="adm-dash">
      {error && <Notice tone="bad">{error}</Notice>}
      {done && <Notice tone="good">{done}</Notice>}
      <div className="adm-grid adm-grid-2 adm-rel">
        <Card title="Upload a build">
          <div
            className={`rel-drop${over ? ' over' : ''}${file ? ' has' : ''}`}
            onDragOver={(e) => (e.preventDefault(), setOver(true))}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
            onClick={() => input.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
          >
            <input ref={input} type="file" accept=".jar,application/java-archive" hidden onChange={(e) => choose(e.target.files?.[0])} />
            {file ? (
              <>
                <strong>{file.name}</strong>
                <span className="muted small">{size(file.size)} · click to choose a different file</span>
              </>
            ) : (
              <>
                <strong>Drop a .jar here</strong>
                <span className="muted small">or click to browse. Names like skystats-1.2.0+26.2.jar fill in the fields for you. Up to 40 MB.</span>
              </>
            )}
          </div>
          <div className="rel-fields">
            <label>
              <span>Mod version</span>
              <input className="ui-input" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.2.0" maxLength={32} />
            </label>
            <label>
              <span>Minecraft versions</span>
              <input className="ui-input" value={mcText} onChange={(e) => setMcText(e.target.value)} placeholder="26.2, 26.3" />
            </label>
          </div>
          {mcs.length > 1 && <p className="muted small">The same file is published once for each of these {mcs.length} Minecraft versions.</p>}
          <Segmented label="Channel" value={channel} options={[{ key: 'release', label: 'Release' }, { key: 'beta', label: 'Beta' }]} onChange={setChannel} />
          <label className="rel-notes">
            <span>Changelog (optional)</span>
            <textarea className="ui-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="What changed in this version" />
          </label>
          {busy !== null && <progress className="rel-progress" value={busy} max={1} aria-label="Upload progress" />}
          <div className="set-actions">
            <Button onClick={() => void publish()} disabled={!ready}>{busy !== null ? 'Uploading…' : 'Publish'}</Button>
          </div>
        </Card>

        <Card title="How this works">
          <ul className="rel-help">
            <li>Published builds show up on the public download page straight away, next to the GitHub releases.</li>
            <li>If a version exists on both, the uploaded jar is used for that Minecraft version.</li>
            <li>Each build is kept with its SHA-256, so players can verify the file.</li>
            <li>To replace a jar, delete it and upload again.</li>
            <li>Files are stored on the server in the <code>MOD_FILES_DIR</code> folder. Back it up with the rest of the data.</li>
          </ul>
        </Card>
      </div>

      <h2 className="section-title">Published builds</h2>
      {builds === null ? (
        <p className="muted">Loading…</p>
      ) : builds.length === 0 ? (
        <p className="muted">Nothing uploaded yet. Releases on GitHub are listed on the download page without needing this.</p>
      ) : (
        <div className="adm-grid adm-grid-2">
          {[...groups.entries()].map(([v, list]) => (
            <Card key={v} title={`SkyStats ${v}`} action={<span className="adm-stat-sub">{new Date(list[0]!.createdAt).toLocaleDateString('en-GB')}</span>}>
              {list[0]!.notes && <p className="muted small">{list[0]!.notes}</p>}
              <ul className="rel-builds">
                {list.map((b) => (
                  <li key={b.id}>
                    <span className="grow">
                      <strong>Minecraft {b.minecraftVersion}</strong> {b.channel === 'beta' && <Badge tone="warn">Beta</Badge>}
                      <span className="muted small rel-meta">{b.filename} · {size(b.sizeBytes)} · {b.downloads} downloads · <code title={b.sha256}>{b.sha256.slice(0, 10)}</code></span>
                    </span>
                    <a className="ui-btn ui-btn-secondary ui-btn-sm" href={`${base}${b.url}`} download>Download</a>
                    <Button size="sm" variant="danger-outline" onClick={() => setRemoving(b)}>Delete</Button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog open={removing !== null} onClose={() => setRemoving(null)} title="Delete this build?" confirmLabel="Delete" tone="danger" onConfirm={async () => {
          if (removing) await remove(removing);
        }}>
        <p>{removing ? `SkyStats ${removing.version} for Minecraft ${removing.minecraftVersion}` : ''} will be removed from the download page and the file deleted from the server.</p>
      </ConfirmDialog>
    </div>
  );
}
