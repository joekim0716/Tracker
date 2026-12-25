import { useSyncExternalStore } from 'react';
import {
  blankDay,
  cleanDay,
  cleanMeals,
  cleanTemplates,
  loadAll,
  saveDay,
  saveMeals,
  saveRecent,
  saveSettings,
  saveTemplates,
  type RecentFood,
  type SaveResult
} from './storage';
import type { Day, FoodEntry, Meal, Settings, Template, Workout } from './types';

type State = {
  days: Record<string, Day>;
  settings: Settings;
  recent: RecentFood[];
  meals: Meal[];
  templates: Template[];
  lastSave: SaveResult;
};

let state: State = { ...loadAll(), lastSave: 'ok' };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  emit();
};

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useStore = <T>(pick: (s: State) => T) => useSyncExternalStore(subscribe, () => pick(state));

export const getDay = (date: string) => state.days[date] ?? blankDay(date);
export const useDay = (date: string) => useStore((s) => s.days[date]) ?? blankDay(date);

const changeDay = (date: string, mutate: (d: Day) => Day) => {
  const next = mutate(getDay(date));
  const lastSave = saveDay(next);
  const days = { ...state.days };
  if (!next.foods.length && !next.workouts.length && next.weight == null && !next.water) delete days[date];
  else days[date] = next;
  set({ days, lastSave });
  return lastSave;
};

export const addFood = (date: string, e: FoodEntry) => {
  rememberFood(e);
  return changeDay(date, (d) => ({ ...d, foods: [...d.foods, e] }));
};
export const removeFood = (date: string, id: string) => changeDay(date, (d) => ({ ...d, foods: d.foods.filter((x) => x.id !== id) }));
export const addWorkout = (date: string, w: Workout) => changeDay(date, (d) => ({ ...d, workouts: [...d.workouts, w] }));
export const removeWorkout = (date: string, id: string) =>
  changeDay(date, (d) => ({
    ...d,
    workouts: d.workouts.filter((x) => x.id !== id)
  }));
export const setWater = (date: string, cups: number) =>
  changeDay(date, (d) => {
    const n = Math.min(60, Math.max(0, Math.round(cups)));
    const { water: _w, ...rest } = d;
    return n ? { ...rest, water: n } : rest;
  });
export const setWeight = (date: string, w: number | null) => changeDay(date, (d) => ({ ...d, weight: w }));

export const updateSettings = (patch: Partial<Settings>) => {
  const settings = { ...state.settings, ...patch };
  const lastSave = saveSettings(settings);
  set({ settings, lastSave });
  return lastSave;
};

/** Keeps a short list of foods used before, so they can be added again in one tap. */
const rememberFood = (e: FoodEntry) => {
  const key = e.items
    .map((i) => `${i.name}|${i.amount}|${i.cal}`)
    .join(';')
    .toLowerCase();
  const old = state.recent.find((r) => r.key === key);
  const entry: RecentFood = {
    key,
    label: e.text,
    items: e.items,
    uses: (old?.uses ?? 0) + 1,
    last: Date.now()
  };
  const recent = [entry, ...state.recent.filter((r) => r.key !== key)].slice(0, 60);
  saveRecent(recent);
  state = { ...state, recent };
};
export const forgetRecent = (key: string) => {
  const recent = state.recent.filter((r) => r.key !== key);
  saveRecent(recent);
  set({ recent });
};

/** Every workout name used before, newest first, with the last one logged. */
export const workoutHistory = () => {
  const seen = new Map<string, Workout>();
  const dates = Object.keys(state.days).sort().reverse();
  for (const date of dates)
    for (const w of [...state.days[date].workouts].reverse()) {
      const k = w.name.toLowerCase();
      if (!seen.has(k)) seen.set(k, w);
    }
  return [...seen.values()];
};

/** Adds days from a backup. Entries already here (same id) are kept once;
 *  body weight from the backup fills in only days that have none. */
export const mergeDays = (incoming: unknown[]) => {
  let added = 0;
  let failed: SaveResult = 'ok';
  const days = { ...state.days };
  for (const raw of incoming) {
    const d = cleanDay(raw);
    if (!d) continue;
    const cur = days[d.date] ?? blankDay(d.date);
    const foodIds = new Set(cur.foods.map((x) => x.id));
    const woIds = new Set(cur.workouts.map((x) => x.id));
    const foods = [...cur.foods, ...d.foods.filter((x) => !foodIds.has(x.id))];
    const workouts = [...cur.workouts, ...d.workouts.filter((x) => !woIds.has(x.id))];
    const next: Day = {
      date: d.date,
      foods,
      workouts,
      weight: cur.weight ?? d.weight,
      ...((cur.water ?? d.water) ? { water: Math.max(cur.water ?? 0, d.water ?? 0) } : {})
    };
    added += foods.length - cur.foods.length + workouts.length - cur.workouts.length + (cur.weight == null && d.weight != null ? 1 : 0);
    const r = saveDay(next);
    if (r !== 'ok') failed = r;
    days[d.date] = next;
  }
  set({ days, lastSave: failed });
  return { added, result: failed };
};

/** Saved meals and routines: newest first, one per name. */
export const saveMeal = (m: Meal) => {
  const meals = [m, ...state.meals.filter((x) => x.id !== m.id && x.name.toLowerCase() !== m.name.toLowerCase())].slice(0, 60);
  const lastSave = saveMeals(meals);
  set({ meals, lastSave });
  return lastSave;
};
export const deleteMeal = (id: string) => {
  const meals = state.meals.filter((x) => x.id !== id);
  set({ meals, lastSave: saveMeals(meals) });
};
export const saveTemplate = (t: Template) => {
  const templates = [t, ...state.templates.filter((x) => x.id !== t.id && x.name.toLowerCase() !== t.name.toLowerCase())].slice(0, 40);
  const lastSave = saveTemplates(templates);
  set({ templates, lastSave });
  return lastSave;
};
export const deleteTemplate = (id: string) => {
  const templates = state.templates.filter((x) => x.id !== id);
  set({ templates, lastSave: saveTemplates(templates) });
};
/** Adds meals and routines from a backup, skipping ones already here. */
export const mergeSaved = (meals: unknown, templates: unknown) => {
  const m = cleanMeals(meals).filter((x) => !state.meals.some((y) => y.id === x.id || y.name.toLowerCase() === x.name.toLowerCase()));
  const t = cleanTemplates(templates).filter((x) => !state.templates.some((y) => y.id === x.id || y.name.toLowerCase() === x.name.toLowerCase()));
  if (m.length) (set({ meals: [...state.meals, ...m].slice(0, 60) }), saveMeals(state.meals));
  if (t.length) (set({ templates: [...state.templates, ...t].slice(0, 40) }), saveTemplates(state.templates));
  return m.length + t.length;
};

export const allDays = () => state.days;
export const allMeals = () => state.meals;
export const allTemplates = () => state.templates;
export const allSettings = () => state.settings;

/** Pick up changes made in another window of the app (rare, but cheap). */
addEventListener('storage', (e) => {
  if (e.key?.startsWith('t1:')) set({ ...loadAll() });
});
