import { COMMON_FOODS } from './foods';
import { itemTotals, num } from './num';
import type { FoodChoice, Goals, Totals } from './types';
import type { RecentFood } from './storage';

/**
 * "What should I eat?": suggests foods that fit what's left of the day's goals.
 * Works only from the built-in foods and the person's recent foods, so it needs
 * no connection and no paid service.
 */

export type Left = { cal: number | null; p: number | null; c: number | null; f: number | null };
export type Focus = 'protein' | 'carbs' | 'fat' | 'balanced' | 'light';
export type Idea = {
  key: string;
  name: string;
  portion: string;
  grams: number;
  n: { cal: number; p: number; c: number; f: number };
  choice?: FoodChoice;
  recent?: RecentFood;
};

// Things people add to food rather than eat as a food.
const SKIP = /soda|sports drink|olive oil|mayonnaise|ketchup|ranch|soy sauce|^sugar|^honey|^butter|cream cheese|coffee|whey protein powder/i;

export const leftOf = (goals: Goals, t: Totals): Left => ({
  cal: goals.cal ? goals.cal - t.cal : null,
  p: goals.p ? goals.p - t.p : null,
  c: goals.c ? goals.c - t.c : null,
  f: goals.f ? goals.f - t.f : null
});

/** Which macro matters most for the rest of the day. */
export const focusOf = (l: Left): Focus => {
  if (l.cal != null && l.cal <= 60) return 'light';
  const cal = l.cal != null ? Math.max(l.cal, 1) : null;
  // Share of the remaining calories each macro still needs.
  const share = (g: number | null, kcal: number) => (g == null || cal == null ? (g != null && g > 0 ? 0.5 : 0) : (Math.max(0, g) * kcal) / cal);
  const sp = share(l.p, 4),
    sc = share(l.c, 4),
    sf = share(l.f, 9);
  if (sp >= 0.35 && sp >= sc) return 'protein';
  if (sc >= 0.6) return 'carbs';
  if (sf >= 0.45) return 'fat';
  return 'balanced';
};

// One suggestion should be a snack or a part of a meal, not the whole rest of the day.
const maxCalFor = (l: Left) => (l.cal == null ? 650 : Math.max(220, Math.min(l.cal * 0.45, 750)));

const fitsPortion = (n: Idea['n'], l: Left) => {
  if (l.cal != null && n.cal > Math.max(l.cal, 0) + 25) return false;
  if (n.cal > maxCalFor(l)) return false;
  if (l.f != null && l.f <= 3 && n.f > 4) return false;
  if (l.c != null && l.c <= 5 && n.c > 8) return false;
  return true;
};

const score = (n: Idea['n'], l: Left, focus: Focus) => {
  const cal = Math.max(n.cal, 1);
  const pd = (n.p * 4) / cal,
    cd = (n.c * 4) / cal,
    fd = (n.f * 9) / cal;
  // How much of what's left this food uses up, without going past it.
  const use = (have: number, left: number | null) => (left == null || left <= 0 ? 0 : Math.min(have, left) / left);
  const fill = (use(n.p, l.p) + use(n.c, l.c) + use(n.f, l.f) + use(n.cal, l.cal)) / 4;
  const over = (have: number, left: number | null) => (left == null ? 0 : Math.max(0, have - Math.max(left, 0)) / Math.max(Math.abs(left), 10));
  const penalty = over(n.p, l.p) * 0.2 + over(n.c, l.c) + over(n.f, l.f);
  // Balanced days still lean toward foods with real protein in them.
  const lean = focus === 'protein' || focus === 'light' ? pd * 1.6 : focus === 'carbs' ? cd + 0.3 * pd : focus === 'fat' ? fd + 0.3 * pd : 0.8 * pd;
  return lean + fill * 0.8 - penalty * 0.6;
};

export const suggest = (l: Left, recent: RecentFood[], limit = 8): { focus: Focus; ideas: Idea[] } => {
  const focus = focusOf(l);
  const ideas: (Idea & { s: number })[] = [];
  for (const f of COMMON_FOODS) {
    if (SKIP.test(f.name)) continue;
    // Try each portion once or twice, and keep the best-scoring one that fits.
    let best: (Idea & { s: number }) | null = null;
    for (const p of f.portions)
      for (const q of [1, 2]) {
        // Doubling only makes sense for small portions, like one egg or one slice.
        if (q === 2 && (f.per100.cal * p.g) / 100 > 160) continue;
        const g = p.g * q;
        const k = g / 100;
        const n = { cal: Math.round(f.per100.cal * k), p: f.per100.p * k, c: f.per100.c * k, f: f.per100.f * k };
        if (n.cal < 40 && focus !== 'light') continue;
        if (!fitsPortion(n, l)) continue;
        const s = score(n, l, focus);
        if (!best || s > best.s) best = { key: f.key + ':' + g, name: f.name, portion: q === 1 ? p.label : `2 × ${p.label}`, grams: g, n, choice: f, s };
      }
    if (best) ideas.push(best);
  }
  for (const r of recent.slice(0, 30)) {
    const t = itemTotals(r.items);
    const n = { cal: Math.round(t.cal), p: t.p, c: t.c, f: t.f };
    if (!n.cal || !fitsPortion(n, l)) continue;
    // Foods you already eat get a small nudge.
    ideas.push({
      key: 'recent:' + r.key,
      name: r.label,
      portion:
        r.items
          .map((i) => i.amount)
          .filter(Boolean)
          .join(', ') || 'Same as before',
      grams: 0,
      n,
      recent: r,
      s: score(n, l, focus) + 0.15
    });
  }
  ideas.sort((a, b) => b.s - a.s);
  const seen = new Set<string>();
  const out: Idea[] = [];
  for (const i of ideas) {
    const k = i.name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(i);
    if (out.length >= limit) break;
  }
  return { focus, ideas: out };
};

export const hasGoals = (g: Goals) => !!(num(g.cal) || num(g.p) || num(g.c) || num(g.f));
