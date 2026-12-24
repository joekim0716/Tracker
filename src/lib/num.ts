import type { Day, FoodItem, Totals, Workout } from "./types";

/** A finite, non-negative number, or 0. */
export const num = (v: unknown) => {
  const x = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v);
  return Number.isFinite(x) && x > 0 ? x : 0;
};
export const r0 = (x: number) => Math.round(x);
export const r1 = (x: number) => Math.round(x * 10) / 10;
export const fmt = (x: number) => r0(x).toLocaleString();
export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const itemTotals = (items: FoodItem[]) => {
  const t = { cal: 0, p: 0, c: 0, f: 0 };
  for (const it of items) {
    t.cal += num(it.cal);
    t.p += num(it.p);
    t.c += num(it.c);
    t.f += num(it.f);
  }
  return t;
};

/** Pounds moved: weight x sets x reps, for strength and weighted bodyweight sets. */
export const liftTotal = (w: Workout) =>
  w.kind === "strength" || w.kind === "bodyweight"
    ? num(w.weight) * num(w.sets) * num(w.reps)
    : 0;

export const dayTotals = (d: Day): Totals => {
  const t: Totals = {
    cal: 0,
    p: 0,
    c: 0,
    f: 0,
    lift: 0,
    minutes: 0,
    miles: 0,
    workouts: d.workouts.length,
  };
  for (const e of d.foods) {
    const x = itemTotals(e.items);
    t.cal += x.cal;
    t.p += x.p;
    t.c += x.c;
    t.f += x.f;
  }
  for (const w of d.workouts) {
    t.lift += liftTotal(w);
    t.minutes += num(w.minutes);
    t.miles += num(w.distance);
  }
  return t;
};
