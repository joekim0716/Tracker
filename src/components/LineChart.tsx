import { useEffect, useRef, useState } from 'react';
import type { Point } from '../lib/progress';
import { shortDay } from '../lib/date';

/** trend, when given, has one point for each point in points (same dates). */
type Props = { points: Point[]; unit: string; label: string; height?: number; trend?: Point[] };

const niceStep = (span: number) => {
  const raw = span / 3;
  const pow = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
};

/** A line graph drawn in plain SVG. Touch and drag across it to read each day. */
export function LineChart({ points, unit, label, height = 168, trend }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setActive(null), [points]);

  if (!points.length) return null;

  const padL = 6,
    padR = 40,
    padT = 14,
    padB = 26;
  const H = height;
  const tr = trend && trend.length === points.length ? trend : null;
  const vs = [...points.map((p) => p.v), ...(tr ? tr.map((p) => p.v) : [])];
  let lo = Math.min(...vs),
    hi = Math.max(...vs);
  if (hi - lo < 4) {
    const mid = (hi + lo) / 2;
    lo = mid - 2;
    hi = mid + 2;
  }
  const step = niceStep(hi - lo);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);

  const t0 = points[0].t,
    t1 = points[points.length - 1].t;
  const X = (t: number) => (t1 === t0 ? (padL + w - padR) / 2 : padL + ((t - t0) / (t1 - t0)) * (w - padL - padR));
  const Y = (v: number) => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
  const main = tr ?? points;
  const trendLine = tr ? tr.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('') : '';
  const mainLine = tr ? trendLine : line;
  const area = main.length > 1 ? `${mainLine}L${X(t1).toFixed(1)},${H - padB}L${X(t0).toFixed(1)},${H - padB}Z` : '';

  const pick = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const x = clientX - r.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(X(points[i].t) - x) < Math.abs(X(points[best].t) - x)) best = i;
    setActive(best);
  };
  const a = active != null ? points[active] : null;
  const last = points[points.length - 1];
  const aTrend = tr && active != null ? tr[active] : null;
  const lastTrend = tr ? tr[tr.length - 1] : null;
  const showDots = points.length <= 40;

  return (
    <div className="chart">
      <div className="chartread" aria-live="polite">
        {a ? (
          <>
            <b className="num">
              {a.v.toLocaleString()} {unit}
            </b>
            <span>
              {shortDay(a.date)}
              {a.note ? ` · ${a.note}` : ''}
              {aTrend ? ` · trend ${aTrend.v.toLocaleString()} ${unit}` : ''}
            </span>
          </>
        ) : lastTrend ? (
          <>
            <b className="num">
              {lastTrend.v.toLocaleString()} {unit}
            </b>
            <span>
              Trend · last weighed {last.v.toLocaleString()} {unit} on {shortDay(last.date)}
            </span>
          </>
        ) : (
          <>
            <b className="num">
              {last.v.toLocaleString()} {unit}
            </b>
            <span>
              Latest, {shortDay(last.date)}
              {last.note ? ` · ${last.note}` : ''}
            </span>
          </>
        )}
      </div>
      <div
        ref={box}
        className="chartbox"
        style={{ height: H }}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          pick(e.clientX);
        }}
        onPointerMove={(e) => e.buttons && pick(e.clientX)}
        onPointerUp={() => setTimeout(() => setActive(null), 1800)}
        onPointerCancel={() => setActive(null)}
      >
        <svg width={w} height={H} role="img" aria-label={`${label}: ${points.length} entries, latest ${last.v} ${unit}`}>
          {ticks.map((v) => (
            <g key={v}>
              <line className="grid" x1={padL} x2={w - padR + 4} y1={Y(v)} y2={Y(v)} />
              <text className="tick" x={w - padR + 8} y={Y(v) + 4}>
                {v.toLocaleString()}
              </text>
            </g>
          ))}
          {area && <path className="area" d={area} />}
          {points.length > 1 && <path className={tr ? 'line raw' : 'line'} d={line} />}
          {tr && tr.length > 1 && <path className="line" d={trendLine} />}
          {showDots &&
            points.map((p, i) => (
              <circle key={p.date} className={'dot' + (tr ? ' raw' : '') + (i === active ? ' on' : '')} cx={X(p.t)} cy={Y(p.v)} r={i === active ? 5.5 : 3.5} />
            ))}
          {!showDots && a && <circle className="dot on" cx={X(a.t)} cy={Y(a.v)} r={5.5} />}
          {a && <line className="cursor" x1={X(a.t)} x2={X(a.t)} y1={padT - 6} y2={H - padB} />}
          <text className="tick" x={padL} y={H - 6}>
            {shortDay(points[0].date)}
          </text>
          {points.length > 1 && (
            <text className="tick" x={w - padR} y={H - 6} textAnchor="end">
              {shortDay(last.date)}
            </text>
          )}
        </svg>
      </div>
    </div>
  );
}
