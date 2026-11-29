import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface ToastItem {
  id: number;
  text: string;
  tone: 'good' | 'bad';
  undo?: () => void;
}
interface ToastApi {
  /** A small "Saved" note at the bottom of the screen for 3 seconds, with Undo when given one */
  toast: (text: string, opts?: { undo?: () => void; tone?: 'good' | 'bad' }) => void;
}
const Ctx = createContext<ToastApi>({ toast: () => {} });

/** Settings save on change: each change shows a toast (with Undo) instead of a Save button */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const toast = useCallback<ToastApi['toast']>(
    (text, opts) => {
      const id = next.current++;
      setItems((l) => [...l.slice(-2), { id, text, tone: opts?.tone ?? 'good', undo: opts?.undo }]);
      setTimeout(() => dismiss(id), 3000);
    },
    [dismiss],
  );
  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className="ui-toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`ui-toast ${t.tone}`}>
            <span className="ui-dot" aria-hidden />
            {t.text}
            {t.undo && (
              <button
                type="button"
                onClick={() => {
                  t.undo?.();
                  dismiss(t.id);
                }}
              >
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx).toast;
