import { useState, type ReactNode } from 'react';
import { Button } from './Button';

/**
 * GitHub-style danger row that opens in place: a warning, "Type X to confirm", then the button
 * unlocks. Errors show inline and the row stays open.
 */
export function DangerConfirm({ title, description, label, warn, word, onConfirm }: {
  title: string;
  description: ReactNode;
  label: string;
  warn: ReactNode;
  word: string;
  onConfirm: () => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = typed === word;
  const close = () => (setOpen(false), setTyped(''), setError(null));
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      close();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That didn’t work. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ui-danger-item">
      <div className="ui-danger-row">
        <div>
          <strong>{title}</strong>
          <p>{description}</p>
        </div>
        <Button variant="danger-outline" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>{label}</Button>
      </div>
      {open && (
        <div className="ui-danger-confirm fx-in">
          <span>{warn}</span>
          <span className="muted small">Type <strong>{word}</strong> to confirm.</span>
          <div className="ui-row">
            <input aria-label={`Type ${word} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} autoFocus onKeyDown={(e) => e.key === 'Enter' && ok && void run()} />
            <Button variant="danger" disabled={!ok || busy} onClick={() => void run()}>{busy ? 'Working…' : `I understand, ${label.toLowerCase()}`}</Button>
            <Button variant="secondary" onClick={close}>Cancel</Button>
          </div>
          {error && <p className="ui-dialog-error">{error}</p>}
        </div>
      )}
    </div>
  );
}
