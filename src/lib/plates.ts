/** Plates per side for a barbell load, using a standard gym set in pounds. */
export const PLATES = [45, 35, 25, 10, 5, 2.5];
export const BARS = [45, 35, 0];
const KEY = 't1:bar';

export const loadBar = (): number => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return BARS.includes(v) && localStorage.getItem(KEY) !== null ? v : 45;
  } catch {
    return 45;
  }
};
export const saveBar = (v: number) => {
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* private mode: keep it for this session only */
  }
};

/** Greedy works for this plate set. Returns plates for one side and the total it really makes. */
export const platesFor = (total: number, bar: number): { side: number[]; made: number } | null => {
  if (!(total > bar)) return null;
  let left = Math.round(((total - bar) / 2) * 10) / 10;
  const side: number[] = [];
  for (const p of PLATES) {
    while (left >= p - 0.001 && side.length < 12) {
      side.push(p);
      left = Math.round((left - p) * 10) / 10;
    }
  }
  if (!side.length) return null;
  const made = bar + 2 * side.reduce((a, b) => a + b, 0);
  return { side, made };
};
