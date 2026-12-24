import { useEffect, useRef, useState } from 'react';

/**
 * Keeps sheets above the iOS keyboard by tracking the visible part of the screen.
 * (Filling the whole screen in the Home Screen app is done in CSS: see the
 * display-mode rule in global.css.)
 */
export const useViewportVars = () => {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement.style;
    const update = () => {
      const inner = window.innerHeight;
      const visibleBottom = vv ? vv.offsetTop + vv.height : inner;
      const kb = Math.max(0, inner - visibleBottom);
      const keyboard = kb > 80;
      root.setProperty('--vvh', (keyboard ? visibleBottom : inner) + 'px');
      root.setProperty('--kb', (keyboard ? kb : 0) + 'px');
      root.setProperty('--foot-safe', keyboard ? '0px' : 'env(safe-area-inset-bottom, 0px)');
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
};

const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts a number up or down to its new value, the way native apps do. */
export const useCountUp = (target: number, ms = 450) => {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduce() || from.current === target) {
      from.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const v = a + (target - a) * e;
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
};

/** The current calendar day, which moves forward at midnight or when the app is reopened. */
export const useClockDay = (get: () => string) => {
  const [d, setD] = useState(get);
  useEffect(() => {
    const check = () => setD(get());
    const t = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, [get]);
  return d;
};
