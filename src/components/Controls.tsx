import { useLayoutEffect, useRef, type ReactNode } from "react";
import { IconMinus, IconPlus } from "./Icons";
import { num } from "../lib/num";

/** A segmented control with a sliding thumb. */
export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const i = Math.max(
    0,
    options.findIndex((o) => o.v === value),
  );
  return (
    <div className="seg" role="group" aria-label={label}>
      <span
        className="thumb"
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          transform: `translateX(${i * 100}%)`,
        }}
      />
      {options.map((o) => (
        <button
          key={o.v}
          aria-pressed={o.v === value}
          onClick={() => onChange(o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

type NumProps = {
  value: string;
  onChange: (v: string) => void;
  step?: number;
  min?: number;
  label: string;
  decimal?: boolean;
  placeholder?: string;
};

const trim = (x: number) => String(Math.round(x * 100) / 100);

/** A number field with − and + buttons. Keeps the text the person typed. */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  label,
  decimal = true,
  placeholder,
}: NumProps) {
  const bump = (d: number) => onChange(trim(Math.max(min, num(value) + d)));
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label={`Less ${label}`}
        onClick={() => bump(-step)}
        disabled={num(value) <= min}
      >
        <IconMinus />
      </button>
      <input
        aria-label={label}
        inputMode={decimal ? "decimal" : "numeric"}
        enterKeyHint="done"
        value={value}
        placeholder={placeholder ?? "0"}
        onChange={(e) =>
          onChange(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))
        }
        onFocus={(e) => e.target.select()}
      />
      <button
        type="button"
        aria-label={`More ${label}`}
        onClick={() => bump(step)}
      >
        <IconPlus />
      </button>
    </div>
  );
}

export function NumField({
  label,
  value,
  onChange,
  placeholder,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  suffix?: string;
}) {
  return (
    <label className="field">
      <span>
        {label}
        {suffix ? ` (${suffix})` : ""}
      </span>
      <input
        className="input num"
        inputMode="decimal"
        enterKeyHint="done"
        value={value}
        placeholder={placeholder ?? ""}
        onChange={(e) =>
          onChange(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))
        }
      />
    </label>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Keeps the selected chip in view when a row of chips scrolls sideways. */
export function useScrollIntoView(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [dep]);
  return ref;
}
