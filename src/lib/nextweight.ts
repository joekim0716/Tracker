import { num } from './num';
import type { Day } from './types';

export type NextHint = { lastWeight: number; lastReps: number; weight: number; reps: number; bump: boolean };

const BIG = /squat|deadlift|leg press|hip thrust|rack pull/i;

/**
 * A simple double-progression hint. If last time you did at least as many reps
 * as any earlier time at that same weight, add a small step: 5 lb, or 10 lb for
 * big lower-body lifts. Otherwise stay at that weight and aim for one more rep.
 */
export const nextHint = (days: Record<string, Day>, name: string, before?: string): NextHint | null => {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  const sets = Object.values(days)
    .filter((d) => !before || d.date < before)
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((d) => d.workouts.filter((w) => w.kind === 'strength' && w.name.trim().toLowerCase() === key && num(w.weight) > 0 && num(w.reps) > 0));
  if (!sets.length) return null;
  const last = sets[sets.length - 1];
  const lw = num(last.weight);
  const lr = num(last.reps);
  const earlier = sets.slice(0, -1).filter((w) => Math.abs(num(w.weight) - lw) < 0.01);
  const matched = earlier.length ? lr >= Math.max(...earlier.map((w) => num(w.reps))) : lr >= 12;
  if (matched) {
    const step = BIG.test(key) ? 10 : 5;
    const target = earlier.length ? Math.min(...earlier.map((w) => num(w.reps)), lr) : Math.max(6, lr - 4);
    return { lastWeight: lw, lastReps: lr, weight: lw + step, reps: target, bump: true };
  }
  return { lastWeight: lw, lastReps: lr, weight: lw, reps: lr + 1, bump: false };
};
