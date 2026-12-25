import { shiftDay, toDate, today, ymd } from './date';
import { dayTotals, num } from './num';
import { isPR, prKind, prValue } from './pr';
import type { Day } from './types';

export const mondayOf = (s: string) => {
  const d = toDate(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
};

export type WeekStats = {
  start: string;
  end: string;
  workoutDays: number;
  exercises: number;
  lb: number;
  minutes: number;
  miles: number;
  prs: { name: string; text: string }[];
  prGain: number; // pounds added to estimated maxes this week, summed over exercises
  foodDays: number;
  avgCal: number;
  avgP: number;
  weightFrom: number | null;
  weightTo: number | null;
  avgWater: number;
};

/** Everything about one Monday-to-Sunday week, for the recap and the weekly challenge. */
export const weekStats = (days: Record<string, Day>, start: string): WeekStats => {
  const end = shiftDay(start, 6);
  const week = Array.from({ length: 7 }, (_, i) => days[shiftDay(start, i)]).filter(Boolean) as Day[];
  let lb = 0,
    minutes = 0,
    miles = 0,
    exercises = 0,
    workoutDays = 0;
  const prs: WeekStats['prs'] = [];
  for (const d of week) {
    const t = dayTotals(d);
    lb += t.lift;
    minutes += t.minutes;
    miles += t.miles;
    exercises += d.workouts.length;
    if (d.workouts.length) workoutDays++;
    for (const w of d.workouts)
      if (isPR(days, w, d.date)) prs.push({ name: w.name, text: num(w.weight) ? `${num(w.weight)} lb × ${num(w.reps)}` : `${num(w.reps)} reps` });
  }
  // Best estimated max per exercise before the week and during it.
  const before = new Map<string, number>();
  const during = new Map<string, number>();
  for (const d of Object.values(days)) {
    if (d.date > end) continue;
    for (const w of d.workouts) {
      if (prKind(w) !== 'max') continue;
      const k = w.name.trim().toLowerCase();
      const m = d.date < start ? before : during;
      m.set(k, Math.max(m.get(k) ?? 0, prValue(w)));
    }
  }
  let prGain = 0;
  for (const [k, v] of during) {
    const b = before.get(k);
    if (b && v > b) prGain += v - b;
  }
  const fed = week.filter((d) => d.foods.length);
  const tot = fed.map(dayTotals);
  const weighed = week.filter((d) => d.weight != null);
  const watered = week.filter((d) => d.water);
  return {
    start,
    end,
    workoutDays,
    exercises,
    lb,
    minutes,
    miles,
    prs,
    prGain: Math.round(prGain),
    foodDays: fed.length,
    avgCal: fed.length ? tot.reduce((a, t) => a + t.cal, 0) / fed.length : 0,
    avgP: fed.length ? tot.reduce((a, t) => a + t.p, 0) / fed.length : 0,
    weightFrom: weighed.length >= 2 ? weighed[0].weight : null,
    weightTo: weighed.length ? weighed[weighed.length - 1].weight : null,
    avgWater: watered.length ? watered.reduce((a, d) => a + (d.water ?? 0), 0) / watered.length : 0
  };
};

const SEEN = 't1:recapSeen';
/** Which week's recap to open by itself: this week on Sunday evening, or last
 *  week on Monday or Tuesday if it wasn't seen. Null when there's nothing to show. */
export const recapToShow = (days: Record<string, Day>, now = new Date()): string | null => {
  const t = today();
  const dow = now.getDay();
  const thisMon = mondayOf(t);
  const week = dow === 0 && now.getHours() >= 18 ? thisMon : dow === 1 || dow === 2 ? shiftDay(thisMon, -7) : null;
  if (!week) return null;
  try {
    if (localStorage.getItem(SEEN) === week) return null;
  } catch {
    return null;
  }
  const s = weekStats(days, week);
  return s.workoutDays || s.foodDays ? week : null;
};
export const markRecapSeen = (week: string) => {
  try {
    localStorage.setItem(SEEN, week);
  } catch {
    /* fine */
  }
};
