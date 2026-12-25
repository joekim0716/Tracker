import { useEffect, useState } from 'react';

type C = { id: number; title: string; text: string };
let push: (c: Omit<C, 'id'>) => void = () => {};
export const celebrate = (title: string, text: string) => push({ title, text });

const COLORS = ['var(--acc)', 'var(--p)', 'var(--c)', 'var(--f)', '#f6f0e9'];

/** A short burst of confetti and a card, for a new personal record. */
export function Celebration() {
  const [c, setC] = useState<C | null>(null);
  useEffect(() => {
    push = (x) => setC({ ...x, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!c) return;
    const t = setTimeout(() => setC((v) => (v?.id === c.id ? null : v)), 3200);
    return () => clearTimeout(t);
  }, [c]);
  if (!c) return null;
  const bits = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2 + Math.random() * 0.4;
    const r = 90 + Math.random() * 120;
    return {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r - 60,
      rot: Math.random() * 720 - 360,
      color: COLORS[i % COLORS.length],
      d: Math.random() * 0.12,
      w: 6 + Math.random() * 5
    };
  });
  return (
    <div className="celebrate" key={c.id} role="status" onClick={() => setC(null)}>
      <div className="burst" aria-hidden="true">
        {bits.map((b, i) => (
          <i
            key={i}
            style={
              {
                '--x': `${b.x}px`,
                '--y': `${b.y}px`,
                '--r': `${b.rot}deg`,
                background: b.color,
                width: b.w,
                height: b.w * 0.45,
                animationDelay: `${b.d}s`
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="prcard">
        <span className="trophy" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
          </svg>
        </span>
        <div>
          <b>{c.title}</b>
          <p>{c.text}</p>
        </div>
      </div>
    </div>
  );
}
