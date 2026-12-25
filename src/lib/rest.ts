import { useSyncExternalStore } from 'react';

/**
 * The rest timer between sets. It keeps the time it ends, not a countdown, so
 * it stays right when the app is in the background or reopened.
 */
type Rest = { end: number; total: number } | null;
const KEY = 't1:rest';
let rest: Rest = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && v.end > Date.now() - 60_000 ? v : null;
  } catch {
    return null;
  }
})();
const subs = new Set<() => void>();
const save = (r: Rest) => {
  rest = r;
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r));
    else localStorage.removeItem(KEY);
  } catch {}
  subs.forEach((f) => f());
};
export const useRest = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => rest
  );
export const startRest = (seconds: number) => {
  primeSound();
  save({ end: Date.now() + seconds * 1000, total: seconds });
};
export const addRest = (seconds: number) => {
  if (!rest) return;
  const end = Math.max(Date.now() + 1000, rest.end + seconds * 1000);
  save({ end, total: Math.max(rest.total + seconds, 1) });
};
export const stopRest = () => save(null);

// A short chime when rest is over. iOS only allows sound after a tap, so the
// sound system is woken up on the tap that starts the timer.
let ctx: AudioContext | null = null;
const primeSound = () => {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = ctx ?? new AC();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
};
export const chime = () => {
  try {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [i, f] of [880, 1320].entries()) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, now + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, now + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(now + i * 0.18);
      o.stop(now + i * 0.18 + 0.4);
    }
    navigator.vibrate?.(200);
  } catch {}
};
