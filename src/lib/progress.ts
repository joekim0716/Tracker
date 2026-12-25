import { num } from './num';
import { toDate } from './date';
import type { Day, Workout } from './types';

export type Point = { date: string; t: number; v: number; note: string };

/** Estimated one-rep max (Epley formula): weight × (1 + reps ÷ 30).
 *  It lets 170 × 8 count as stronger than 170 × 6, and compares
 *  different weights and reps on one scale. */
export const estMax = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));

const t1 = (x: number) => String(Math.round(x * 10) / 10);

export const weightSeries = (days: Record<string, Day>, from: string): Point[] =>
  Object.values(days)
    .filter((d) => d.weight != null && d.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      t: toDate(d.date).getTime(),
      v: d.weight as number,
      note: `${t1(d.weight as number)} lb`
    }));

/** Exercises that can be graphed: anything with weight and reps, or bodyweight
 *  sets, newest first. */
export const graphableExercises = (days: Record<string, Day>) => {
  const last = new Map<string, { name: string; kind: Workout['kind']; date: string; count: number }>();
  for (const d of Object.values(days))
    for (const w of d.workouts) {
      if (!(w.kind === 'strength' || w.kind === 'bodyweight') || !num(w.reps)) continue;
      const k = w.name.toLowerCase();
      const cur = last.get(k);
      if (!cur) last.set(k, { name: w.name, kind: w.kind, date: d.date, count: 1 });
      else {
        cur.count++;
        if (d.date > cur.date) Object.assign(cur, { name: w.name, kind: w.kind, date: d.date });
      }
    }
  // Newest first; on the same day, weighted lifts before bodyweight moves.
  return [...last.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || (a.kind === 'strength' ? -1 : 0) - (b.kind === 'strength' ? -1 : 0) || b.count - a.count
  );
};

/** One point per day for an exercise. With weight: the day's best set by
 *  estimated max. Without weight (push-ups and the like): total reps that day. */
export const exerciseSeries = (days: Record<string, Day>, name: string, from: string) => {
  const key = name.toLowerCase();
  const pts: Point[] = [];
  let weighted = false;
  const sorted = Object.values(days).sort((a, b) => a.date.localeCompare(b.date));
  for (const d of sorted) {
    const sets = d.workouts.filter((w) => w.name.toLowerCase() === key && num(w.reps));
    if (sets.some((w) => num(w.weight))) weighted = true;
  }
  for (const d of sorted) {
    if (d.date < from) continue;
    const sets = d.workouts.filter((w) => w.name.toLowerCase() === key && num(w.reps));
    if (!sets.length) continue;
    if (weighted) {
      let best: Workout | null = null;
      let bestV = 0;
      for (const w of sets) {
        const v = estMax(num(w.weight), num(w.reps));
        if (v > bestV) ((best = w), (bestV = v));
      }
      if (!best || !bestV) continue;
      pts.push({
        date: d.date,
        t: toDate(d.date).getTime(),
        v: Math.round(bestV),
        note: `${t1(num(best.weight))} lb × ${t1(num(best.reps))}`
      });
    } else {
      const reps = sets.reduce((a, w) => a + num(w.sets || 1) * num(w.reps), 0);
      pts.push({
        date: d.date,
        t: toDate(d.date).getTime(),
        v: Math.round(reps),
        note: `${Math.round(reps)} reps`
      });
    }
  }
  return { points: pts, weighted };
};

/**
 * Smoothed body-weight trend: an exponential moving average that gives each
 * day about 10% weight, so one salty dinner or a big glass of water barely
 * moves it. Gaps between weigh-ins count as that many days. It starts from the
 * very first weigh-in, even when the graph shows a shorter range.
 */
export const weightTrend = (days: Record<string, Day>, from: string): Point[] => {
  const all = Object.values(days)
    .filter((d) => d.weight != null)
    .sort((a, b) => a.date.localeCompare(b.date));
  const out: Point[] = [];
  let tr: number | null = null;
  let prev = 0;
  for (const d of all) {
    const t = toDate(d.date).getTime();
    const w = d.weight as number;
    if (tr == null) tr = w;
    else {
      const gap = Math.max(1, Math.round((t - prev) / 86_400_000));
      const a = 1 - Math.pow(0.9, gap);
      tr = tr + a * (w - tr);
    }
    prev = t;
    if (d.date >= from) out.push({ date: d.date, t, v: Math.round(tr * 10) / 10, note: '' });
  }
  return out;
};
