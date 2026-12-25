import { isDay } from './date';
import { num, r1, uid } from './num';
import type { Day, FoodEntry, FoodItem, Meal, Settings, Template, Theme, Workout, WorkoutKind } from './types';

/**
 * Everything is kept in this iPhone's localStorage, one key per day.
 * Home Screen web apps keep their own storage, separate from Safari, and
 * iOS does not clear it after a week of no use the way it can for websites.
 */
const PREFIX = 't1:';
const DAY = PREFIX + 'day:';
const SETTINGS = PREFIX + 'settings';
const RECENT = PREFIX + 'recent';
const MEALS = PREFIX + 'meals';
const TEMPLATES = PREFIX + 'templates';

export const blankDay = (date: string): Day => ({
  date,
  foods: [],
  workouts: [],
  weight: null
});
export const defaultSettings = (): Settings => ({
  goals: {},
  theme: 'system',
  restSeconds: 90,
  share: { goals: false, lifts: false, streak: true, week: true },
  cloudBackup: true
});

const str = (v: unknown, max: number) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
const opt = (v: unknown) => {
  const x = num(v);
  return x ? r1(x) : undefined;
};

const cleanItem = (v: any): FoodItem => ({
  name: str(v?.name, 80) || 'Food',
  amount: str(v?.amount, 60),
  cal: Math.round(num(v?.cal ?? v?.calories)),
  p: r1(num(v?.p ?? v?.protein_g)),
  c: r1(num(v?.c ?? v?.carbs_g)),
  f: r1(num(v?.f ?? v?.fat_g))
});

const cleanFood = (v: any): FoodEntry | null => {
  if (!v || typeof v !== 'object') return null;
  const items = (Array.isArray(v.items) ? v.items : []).slice(0, 40).map(cleanItem);
  if (!items.length) return null;
  return {
    id: str(v.id, 40) || uid(),
    text: str(v.text, 300) || items[0].name,
    time: str(v.time, 20),
    ts: num(v.ts) || Date.now(),
    items,
    note: str(v.note, 200) || undefined,
    source: ['common', 'packaged', 'manual', 'recent', 'meal', 'claude'].includes(v.source) ? v.source : undefined
  };
};

const KINDS: WorkoutKind[] = ['strength', 'cardio', 'bodyweight', 'other'];

const cleanWorkout = (v: any): Workout | null => {
  if (!v || typeof v !== 'object') return null;
  const name = str(v.name ?? v.exercise, 60).trim();
  if (!name) return null;
  const kind: WorkoutKind = KINDS.includes(v.kind) ? v.kind : 'strength';
  return {
    id: str(v.id, 40) || uid(),
    kind,
    name,
    weight: opt(v.weight),
    sets: opt(v.sets),
    reps: opt(v.reps),
    minutes: opt(v.minutes),
    distance: opt(v.distance),
    speed: opt(v.speed),
    incline: opt(v.incline),
    note: str(v.note, 200) || undefined,
    ts: num(v.ts) || Date.now()
  };
};

/** Makes any stored or imported day safe to use. Older entries kept lifts in
 *  a "lifts" list; those become strength workouts. */
export const cleanDay = (v: any, date?: string): Day | null => {
  const d = date ?? v?.date;
  if (!isDay(d)) return null;
  const foods = (Array.isArray(v?.foods) ? v.foods : []).map(cleanFood).filter(Boolean) as FoodEntry[];
  const raw = [...(Array.isArray(v?.workouts) ? v.workouts : []), ...(Array.isArray(v?.lifts) ? v.lifts : [])];
  const workouts = raw.map(cleanWorkout).filter(Boolean) as Workout[];
  const w = num(v?.weight);
  const water = Math.min(60, Math.max(0, Math.round(num(v?.water))));
  return { date: d, foods, workouts, weight: w ? r1(w) : null, ...(water ? { water } : {}) };
};

export const cleanSettings = (v: any): Settings => {
  const g = v?.goals ?? {};
  const theme: Theme = v?.theme === 'light' || v?.theme === 'dark' ? v.theme : 'system';
  return {
    goals: {
      cal: num(g.cal) || undefined,
      p: num(g.p) || undefined,
      c: num(g.c) || undefined,
      f: num(g.f) || undefined,
      water: Math.min(60, Math.round(num(g.water))) || undefined
    },
    theme,
    restSeconds: v?.restSeconds === 0 ? 0 : Math.min(600, Math.round(num(v?.restSeconds))) || 90,
    share: { goals: v?.share?.goals === true, lifts: v?.share?.lifts === true, streak: v?.share?.streak !== false, week: v?.share?.week !== false },
    cloudBackup: v?.cloudBackup !== false
  };
};

const read = (key: string) => {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};

export type SaveResult = 'ok' | 'full' | 'failed';
const write = (key: string, value: unknown): SaveResult => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return 'ok';
  } catch (e) {
    return e instanceof DOMException && /quota/i.test(e.name) ? 'full' : 'failed';
  }
};

export const loadAll = () => {
  const days: Record<string, Day> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(DAY)) continue;
    const d = cleanDay(read(k), k.slice(DAY.length));
    if (d) days[d.date] = d;
  }
  return {
    days,
    settings: cleanSettings(read(SETTINGS) ?? {}),
    recent: loadRecent(),
    meals: cleanMeals(read(MEALS)),
    templates: cleanTemplates(read(TEMPLATES))
  };
};

const isEmpty = (d: Day) => !d.foods.length && !d.workouts.length && d.weight == null && !d.water;

export const saveDay = (d: Day): SaveResult => {
  if (isEmpty(d)) {
    try {
      localStorage.removeItem(DAY + d.date);
    } catch {}
    return 'ok';
  }
  return write(DAY + d.date, d);
};
export const saveSettings = (s: Settings) => write(SETTINGS, s);

/** Recently used foods, newest first, for one-tap logging. */
export type RecentFood = {
  key: string;
  label: string;
  items: FoodItem[];
  uses: number;
  last: number;
};
const loadRecent = (): RecentFood[] => {
  const v = read(RECENT);
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 60)
    .map((r: any) => ({
      key: str(r?.key, 200),
      label: str(r?.label, 120),
      items: (Array.isArray(r?.items) ? r.items : []).slice(0, 40).map(cleanItem),
      uses: num(r?.uses) || 1,
      last: num(r?.last)
    }))
    .filter((r) => r.key && r.items.length);
};
export const saveRecent = (r: RecentFood[]) => write(RECENT, r.slice(0, 60));

/** Asks iOS to keep this app's storage even when the phone is low on space. */
export const askPersist = async () => {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
};

export const cleanMeals = (v: unknown): Meal[] =>
  (Array.isArray(v) ? v : [])
    .map((m: any) => {
      const items = (Array.isArray(m?.items) ? m.items : []).slice(0, 40).map(cleanItem);
      const name = str(m?.name, 60).trim();
      return name && items.length ? { id: str(m?.id, 40) || uid(), name, items } : null;
    })
    .filter(Boolean)
    .slice(0, 60) as Meal[];

export const cleanTemplates = (v: unknown): Template[] =>
  (Array.isArray(v) ? v : [])
    .map((t: any) => {
      const steps = (Array.isArray(t?.steps) ? t.steps : [])
        .map((x: any) => ({ kind: KINDS.includes(x?.kind) ? x.kind : 'strength', name: str(x?.name, 60).trim() }))
        .filter((x: any) => x.name)
        .slice(0, 30);
      const name = str(t?.name, 40).trim();
      return name && steps.length ? { id: str(t?.id, 40) || uid(), name, steps } : null;
    })
    .filter(Boolean)
    .slice(0, 40) as Template[];

export const saveMeals = (m: Meal[]) => write(MEALS, m);
export const saveTemplates = (t: Template[]) => write(TEMPLATES, t);
