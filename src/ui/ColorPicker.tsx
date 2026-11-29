import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { hexToHsv, hsvToHex, normalizeHex, type Hsv } from './color';

interface Props {
  value: string;
  onChange: (hex: string) => void;
  label: string;
  /** Quick picks under the picker */
  swatches?: string[];
}

const DEFAULT_SWATCHES = ['#00c805', '#3ddc97', '#2bb3ff', '#5b5bff', '#7c83ff', '#b05bff', '#ff3d77', '#ff7a59', '#ffc53d', '#f5f6f7'];

/**
 * Colour picker: a swatch button that opens a pop-over with a saturation/brightness square, a hue
 * strip, a hex field and quick swatches. Works with mouse, touch and keyboard (arrows on the square
 * and the strip).
 */
export function ColorPicker({ value, onChange, label, swatches = DEFAULT_SWATCHES }: Props) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [text, setText] = useState(value);
  const root = useRef<HTMLDivElement>(null);

  // Follow outside changes (e.g. a preset was picked)
  useEffect(() => {
    if (hsvToHex(hsv) !== value) setHsv(hexToHsv(value));
    setText(value);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const set = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setText(hex);
    onChange(hex);
  };

  const drag = (e: ReactPointerEvent<HTMLDivElement>, apply: (x: number, y: number) => void) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const move = (ev: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      apply(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)));
    };
    move(e);
    el.onpointermove = move;
    el.onpointerup = () => (el.onpointermove = null);
  };

  return (
    <div className="ui-color" ref={root}>
      <button type="button" className="ui-color-button" aria-label={`${label}: ${value}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="ui-color-chip" style={{ background: value }} aria-hidden />
        <span className="ui-color-hex">{value}</span>
      </button>
      {open && (
        <div className="ui-color-pop" role="dialog" aria-label={label}>
          <div
            className="ui-color-sv"
            style={{ backgroundColor: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }}
            role="slider"
            tabIndex={0}
            aria-label="Saturation and brightness"
            aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
            onPointerDown={(e) => drag(e, (x, y) => set({ ...hsv, s: x, v: 1 - y }))}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 0.1 : 0.02;
              const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
              if (!d) return;
              e.preventDefault();
              set({ ...hsv, s: Math.min(1, Math.max(0, hsv.s + d[0]!)), v: Math.min(1, Math.max(0, hsv.v + d[1]!)) });
            }}
          >
            <span className="ui-color-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value }} />
          </div>
          <div
            className="ui-color-hue"
            role="slider"
            tabIndex={0}
            aria-label="Hue"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            onPointerDown={(e) => drag(e, (x) => set({ ...hsv, h: x * 360 }))}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 15 : 3;
              const d = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : 0;
              if (!d) return;
              e.preventDefault();
              set({ ...hsv, h: (hsv.h + d + 360) % 360 });
            }}
          >
            <span className="ui-color-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, top: '50%', background: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }} />
          </div>
          <label className="ui-color-field">
            <span>Hex</span>
            <input
              value={text}
              spellCheck={false}
              onChange={(e) => {
                setText(e.target.value);
                const hex = normalizeHex(e.target.value);
                if (hex) {
                  setHsv(hexToHsv(hex));
                  onChange(hex);
                }
              }}
            />
          </label>
          <div className="ui-color-swatches">
            {swatches.map((s) => (
              <button key={s} type="button" className="ui-color-swatch" style={{ background: s }} aria-label={s} onClick={() => set(hexToHsv(s))} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
