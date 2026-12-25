import { estMax } from './progress';
import { num } from './num';
import type { Day, Workout } from './types';

/**
 * Personal records. With weight, a set is compared by estimated 1-rep max, so
 * more reps at the same weight also count. Without weight (push-ups and the
 * like), by reps in a set.
 */
export type PRKind = 'max' | 'reps';
export const prKind = (w: Workout): PRKind | null => {
  if (!(w.kind === 'strength' || w.kind === 'bodyweight') || !num(w.reps)) return null;
  return num(w.weight) ? 'max' : 'reps';
};
export const prValue = (w: Workout) => (prKind(w) === 'max' ? estMax(num(w.weight), num(w.reps)) : num(w.reps));

const same = (a: Workout, b: Workout) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase() && prKind(a) === prKind(b);

/** The best earlier result for this exercise, or null if it's the first time. */
export const bestBefore = (days: Record<string, Day>, w: Workout, date: string): number | null => {
  let best: number | null = null;
  for (const d of Object.values(days))
    for (const x of d.workouts) {
      if (x.id === w.id || !same(x, w)) continue;
      const earlier = d.date < date || (d.date === date && x.ts < w.ts);
      if (!earlier) continue;
      const v = prValue(x);
      if (best == null || v > best) best = v;
    }
  return best;
};

/** True when this entry beat every earlier one for the same exercise. */
export const isPR = (days: Record<string, Day>, w: Workout, date: string) => {
  if (!prKind(w)) return false;
  const b = bestBefore(days, w, date);
  return b != null && prValue(w) > b + 0.4;
};
