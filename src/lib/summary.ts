import { num, r1 } from './num';
import type { Workout } from './types';

const t1 = (x?: number) => String(r1(num(x)));

/** One line that says what was done, in plain words. */
export const workoutSummary = (w: Workout) => {
  const parts: string[] = [];
  if (w.kind === 'strength') parts.push(`${t1(w.weight)} lb × ${t1(w.sets)} × ${t1(w.reps)}`);
  if (w.kind === 'bodyweight') parts.push(`${t1(w.sets)} × ${t1(w.reps)}${num(w.weight) ? ` with ${t1(w.weight)} lb` : ''}`);
  if (num(w.minutes)) parts.push(`${t1(w.minutes)} min`);
  if (num(w.distance)) parts.push(`${t1(w.distance)} mi`);
  if (num(w.speed)) parts.push(`${t1(w.speed)} mph`);
  if (num(w.incline)) parts.push(`${t1(w.incline)}% incline`);
  if (w.kind === 'other' && w.note) parts.push(w.note);
  return parts.join(' · ');
};
