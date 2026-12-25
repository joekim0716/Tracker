import { shiftDay, toDate, today, ymd } from './date';
import type { Day } from './types';

/** Monday of the week a date falls in. */
const monday = (s: string) => {
  const d = toDate(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
};

/** Days in a row with food logged. Today counts once something is logged;
 *  until then the streak runs through yesterday, so it isn't lost at breakfast. */
export const foodStreak = (days: Record<string, Day>, from = today()) => {
  const has = (s: string) => (days[s]?.foods.length ?? 0) > 0;
  let d = has(from) ? from : shiftDay(from, -1);
  let n = 0;
  while (has(d) && n < 3660) {
    n++;
    d = shiftDay(d, -1);
  }
  return { count: n, today: has(from) };
};

/** Weeks in a row (Monday to Sunday) with at least one workout. This week
 *  counts once you've worked out; until then it runs through last week. */
export const gymStreak = (days: Record<string, Day>, from = today()) => {
  const weeks = new Set<string>();
  for (const d of Object.values(days)) if (d.workouts.length && d.date <= from) weeks.add(monday(d.date));
  const thisWeek = monday(from);
  let w = weeks.has(thisWeek) ? thisWeek : shiftDay(thisWeek, -7);
  let n = 0;
  while (weeks.has(w) && n < 520) {
    n++;
    w = shiftDay(w, -7);
  }
  return { count: n, thisWeek: weeks.has(thisWeek) };
};

/** A short id for one PR, safe to use in a database id: name plus its estimated max. */
export const prKey = (name: string, max: number) =>
  (name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'pr') +
  '-' +
  Math.round(max);
