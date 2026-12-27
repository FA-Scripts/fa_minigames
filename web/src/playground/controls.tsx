import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const iconPaths = {
  chevron: "m6 9 6 6 6-6",
  up: "M12 19V5m-6 6 6-6 6 6",
  close: "M6 6l12 12M18 6 6 18",
  check: "m5 12.5 4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  link: "M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.600l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.400l1-1",
  play: "M8 5.500v13l11-6.500z",
  download: "M12 4v11m-5-4.5 5 5 5-5M5 20h14",
};
export function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg className={`icon icon--${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}

// Closes a popover on an outside press, or when focus moves elsewhere.
function usePopover() {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const blur = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    // Pressing inside the game iframe only blurs this window.
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("blur", blur);
    };
  }, [open]);
  return { root, open, setOpen };
}

export function Segments<T extends string>({ label, value, options, format = String, onChange }: { label: string; value: T; options: readonly T[]; format?: (value: T) => string; onChange: (value: T) => void }) {
  return (
    <fieldset className="segments">
      <legend>{label}</legend>
      <div style={{ "--count": options.length, "--index": options.indexOf(value) } as CSSProperties}>
        {options.map((option) => (
          <label key={option}>
            <input type="radio" name={label} checked={option === value} onChange={() => onChange(option)} />
            <span>{format(option)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Slider({ label, value, shown = String(value), min, max, step, onChange }: { label: string; value: number; shown?: string; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return (
    <label className="slider">
      <span>{label}</span>
      <output>{shown}</output>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={shown}
        style={{ "--fill": (value - min) / (max - min) } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <span>{label}</span><i />
    </button>
  );
}

export function Select({ label, value, options, format, onChange }: { label: string; value: string; options: string[]; format: (value: string) => string; onChange: (value: string) => void }) {
  const { root, open, setOpen } = usePopover();
  const id = useId();
  const [active, setActive] = useState(0);
  const typed = useRef({ text: "", at: 0 });
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const show = () => { setActive(Math.max(0, options.indexOf(value))); setOpen(true); };
  const choose = (index: number) => {
    setOpen(false);
    if (options[index] !== value) onChange(options[index]);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (key === "Tab") return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) { event.preventDefault(); show(); }
      return;
    }
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (key in moves) { event.preventDefault(); setActive(moves[key]); }
    else if (key === "Escape") { event.preventDefault(); setOpen(false); }
    else if (key === "Enter" || key === " ") { event.preventDefault(); choose(active); }
    else if (key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + key.toLowerCase(), at: now };
      const match = options.findIndex((option) => format(option).toLowerCase().startsWith(typed.current.text));
      if (match >= 0) setActive(match);
    }
  };

  return (
    <div className="select" ref={root}>
      <button type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={id}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}>
        <span>{format(value)}</span><Icon name="chevron" />
      </button>
      {open && (
        <ul id={id} ref={list} role="listbox" aria-label={label} className="popover">
          {options.map((option, index) => (
            <li key={option} id={`${id}-${index}`} role="option" aria-selected={option === value} className={index === active ? "is-active" : undefined}
              onPointerMove={() => setActive(index)} onPointerDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
              {format(option)}{option === value && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Hsv = [hue: number, saturation: number, value: number];

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  const sector = !range ? 0 : max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return [sector * 60, max ? range / max : 0, max];
}

export function hsvToHex([hue, saturation, value]: Hsv) {
  const channel = (offset: number) => {
    const k = (offset + hue / 60) % 6;
    return Math.round((value - value * saturation * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`.toUpperCase();
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function ColorPicker({ label, value, swatches, onChange }: { label: string; value: string; swatches: string[]; onChange: (value: string) => void }) {
  const { root, open, setOpen } = usePopover();
  // Kept apart from the hex so greys and black do not lose their hue.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [draft, setDraft] = useState(value);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDraft(value);
    setHsv((current) => (hsvToHex(current) === value ? current : hexToHsv(value)));
  }, [value]);

  const update = useCallback((next: Hsv) => { setHsv(next); onChange(hsvToHex(next)); }, [onChange]);
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    update([hsv[0], clamp((event.clientX - box.left) / box.width), 1 - clamp((event.clientY - box.top) / box.height)]);
  };
  const nudge = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    update([hsv[0], clamp(hsv[1] + move[0]), clamp(hsv[2] + move[1])]);
  };

  return (
    <div className="color" ref={root} onKeyDown={(event) => {
      if (event.key === "Escape" && open) { setOpen(false); trigger.current?.focus(); }
    }}>
      <button type="button" ref={trigger} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i style={{ background: value }} /><span>{label}<small>{value}</small></span>
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label={`${label} color`}>
          <div className="color__field" role="slider" tabIndex={0} aria-label="Saturation and brightness" aria-valuenow={Math.round(hsv[1] * 100)}
            aria-valuetext={`Saturation ${Math.round(hsv[1] * 100)}%, brightness ${Math.round(hsv[2] * 100)}%`}
            style={{ "--hue": hsv[0] } as CSSProperties} onKeyDown={nudge}
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); pick(event); }}
            onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event); }}>
            <i style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: value }} />
          </div>
          <input className="color__hue" type="range" aria-label="Hue" min={0} max={359} value={Math.round(hsv[0])}
            onChange={(event) => update([Number(event.target.value), hsv[1], hsv[2]])} />
          <div className="color__swatches">
            {swatches.map((swatch) => (
              <button key={swatch} type="button" aria-label={swatch} aria-pressed={swatch === value} style={{ background: swatch }} onClick={() => onChange(swatch)} />
            ))}
          </div>
          <input className="color__hex" type="text" aria-label="Hex color" spellCheck={false} maxLength={7} value={draft}
            onBlur={() => setDraft(value)}
            onChange={(event) => {
              const text = event.target.value.trim();
              setDraft(text);
              const hex = `#${text.replace(/^#/, "")}`.toUpperCase();
              if (/^#[0-9A-F]{6}$/.test(hex)) onChange(hex);
            }} />
        </div>
      )}
    </div>
  );
}

export function CopyButton({ text, icon, children }: { text: () => string; icon: "copy" | "link"; children: ReactNode }) {
  const [state, setState] = useState<"" | "Copied" | "Copy failed">("");
  useEffect(() => {
    if (!state) return;
    const timer = window.setTimeout(() => setState(""), 1800);
    return () => window.clearTimeout(timer);
  }, [state]);
  return (
    <button type="button" className="button" aria-live="polite" onClick={() => {
      navigator.clipboard.writeText(text()).then(() => setState("Copied"), () => setState("Copy failed"));
    }}><Icon name={state === "Copied" ? "check" : icon} />{state || children}</button>
  );
}
