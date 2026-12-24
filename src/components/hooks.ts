import { useEffect, useRef, useState } from "react";

/**
 * Sizes the app to the whole screen and keeps sheets above the keyboard.
 *
 * In a Home Screen app with a see-through status bar, iOS can report the
 * window as shorter than the screen by the height of the status bar, which
 * left an empty strip under the tab bar. So when the app runs from the Home
 * Screen, its height comes from the screen itself.
 */
export const useViewportVars = () => {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement.style;
    const standalone =
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      matchMedia("(display-mode: standalone)").matches;
    const update = () => {
      const inner = window.innerHeight;
      const portrait = inner >= window.innerWidth;
      const screenH = portrait
        ? Math.max(screen.height, screen.width)
        : Math.min(screen.height, screen.width);
      const gap = screenH - inner;
      const appH = standalone && gap > 0 && gap <= 80 ? screenH : inner;
      const visibleBottom = vv ? vv.offsetTop + vv.height : inner;
      const keyboard = inner - visibleBottom > 80;
      const kb = keyboard ? Math.max(0, appH - visibleBottom) : 0;
      root.setProperty("--app-h", appH + "px");
      root.setProperty("--vvh", (keyboard ? visibleBottom : appH) + "px");
      root.setProperty("--kb", kb + "px");
      root.setProperty(
        "--foot-safe",
        keyboard ? "0px" : "env(safe-area-inset-bottom, 0px)",
      );
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);
};

const reduce = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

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
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, [get]);
  return d;
};
