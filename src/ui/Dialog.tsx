import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  /** Buttons along the bottom (right aligned) */
  actions?: ReactNode;
  tone?: 'default' | 'danger';
}

/**
 * Modal pop-up on the native <dialog>: focus stays inside, Escape and the backdrop close it, and
 * the page behind can't be clicked. Themed like everything else.
 */
export function Dialog({ open, onClose, title, children, actions, tone = 'default' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`ui-dialog ui-dialog-${tone}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose(); // backdrop
      }}
    >
      {open && (
        <div className="ui-dialog-box">
          <h2 id={titleId}>{title}</h2>
          <div className="ui-dialog-body">{children}</div>
          {actions && <div className="ui-dialog-actions">{actions}</div>}
        </div>
      )}
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  tone?: 'default' | 'danger';
  /** Make the player type this word first, like GitHub's danger zone */
  typeToConfirm?: string;
  /** Extra condition for the confirm button (e.g. something must be ticked) */
  canConfirm?: boolean;
}

/** Yes/no pop-up. Shows the error inline if the action fails, and stays open. */
export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel, tone = 'default', typeToConfirm, canConfirm = true }: ConfirmProps) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setTyped('');
      setError(null);
      setBusy(false);
    }
  }, [open]);
  const ready = canConfirm && (!typeToConfirm || typed === typeToConfirm);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'That didn’t work. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      tone={tone}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={() => void run()} disabled={!ready || busy}>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {typeToConfirm && (
        <label className="ui-field">
          <span>Type <code>{typeToConfirm}</code> to confirm</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
      )}
      {error && <p className="ui-dialog-error" role="alert">{error}</p>}
    </Dialog>
  );
}

export interface ChoiceOption<K extends string> {
  key: K;
  label: string;
  description?: string;
}

interface ChoiceProps<K extends string> extends Omit<ConfirmProps, 'onConfirm'> {
  options: ChoiceOption<K>[];
  onConfirm: (chosen: K[]) => Promise<void> | void;
}

/** Pick one or more options (checkboxes), then confirm. Nothing is ticked to start with. */
export function ChoiceDialog<K extends string>({ options, onConfirm, children, ...rest }: ChoiceProps<K>) {
  const [chosen, setChosen] = useState<K[]>([]);
  useEffect(() => {
    if (rest.open) setChosen([]);
  }, [rest.open]);
  const toggle = (k: K) => setChosen((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));
  return (
    <ConfirmDialog
      {...rest}
      canConfirm={chosen.length > 0}
      onConfirm={() => onConfirm(chosen)}
    >
      {children}
      <fieldset className="ui-choices">
        <legend className="sr-only">Choose</legend>
        {options.map((o) => (
          <label key={o.key} className={`ui-choice ${chosen.includes(o.key) ? 'on' : ''}`}>
            <input type="checkbox" checked={chosen.includes(o.key)} onChange={() => toggle(o.key)} />
            <span>
              <strong>{o.label}</strong>
              {o.description && <span className="muted small">{o.description}</span>}
            </span>
          </label>
        ))}
      </fieldset>
    </ConfirmDialog>
  );
}
