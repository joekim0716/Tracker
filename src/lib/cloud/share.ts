import { estMax } from '../progress';
import { num } from '../num';
import type { Day, Goals, Settings } from '../types';
import { workoutSummary } from '../summary';
import { gymStreak } from '../streaks';
import { mondayOf, weekStats } from '../recap';

/** Best set per exercise, what friends see as your PRs. */
export type SharedPR = { name: string; weight: number; reps: number; max: number; date: string };
export type SharedLift = { date: string; name: string; kind: string; summary: string };
/** This week's numbers for the weekly challenge (Monday to Sunday). */
export type SharedWeek = { start: string; days: number; prGain: number };
export type SharedProfile = {
  username: string;
  prs: SharedPR[];
  goals: Goals | null;
  lifts: SharedLift[] | null;
  streak?: number | null;
  week?: SharedWeek | null;
};

const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** Builds the only thing that leaves the phone: PRs always, goals and the last
 *  week of workouts only when sharing them is turned on, and the gym streak (weeks in a
 *  row with a workout) unless that's turned off. Never food or body weight. */
export const buildShared = (username: string, days: Record<string, Day>, settings: Settings): SharedProfile => {
  const best = new Map<string, SharedPR>();
  const sorted = Object.values(days).sort((a, b) => a.date.localeCompare(b.date));
  for (const d of sorted)
    for (const w of d.workouts) {
      if (!(w.kind === 'strength' || w.kind === 'bodyweight') || !num(w.reps)) continue;
      const weighted = num(w.weight) > 0;
      const max = weighted ? estMax(num(w.weight), num(w.reps)) : num(w.reps);
      const key = w.name.trim().toLowerCase() + (weighted ? '' : ':reps');
      const cur = best.get(key);
      if (!cur || max > cur.max + 0.4)
        best.set(key, { name: w.name.slice(0, 60), weight: num(w.weight), reps: num(w.reps), max: Math.round(max), date: d.date });
    }
  const prs = [...best.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  let lifts: SharedLift[] | null = null;
  if (settings.share.lifts) {
    const from = daysAgo(6);
    lifts = sorted
      .filter((d) => d.date >= from && d.date <= today())
      .flatMap((d) => d.workouts.map((w) => ({ date: d.date, name: w.name.slice(0, 60), kind: w.kind, summary: workoutSummary(w).slice(0, 120) })))
      .reverse()
      .slice(0, 40);
  }
  const g = settings.goals;
  const goals = settings.share.goals && (g.cal || g.p || g.c || g.f) ? { cal: g.cal ?? null, p: g.p ?? null, c: g.c ?? null, f: g.f ?? null } : null;
  const out: SharedProfile = { username, prs, goals: goals as Goals | null, lifts };
  // Left out entirely when off, so a database with the older rules still accepts the rest.
  if (settings.share.streak) out.streak = gymStreak(days).count;
  if (settings.share.week) {
    const w = weekStats(days, mondayOf(today()));
    out.week = { start: w.start, days: w.workoutDays, prGain: w.prGain };
  }
  return out;
};
