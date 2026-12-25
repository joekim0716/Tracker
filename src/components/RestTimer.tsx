import { useEffect, useRef, useState } from 'react';
import { addRest, chime, stopRest, useRest } from '../lib/rest';
import { IconTimer } from './Icons';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** A pill above the tab bar that counts down your rest, with ±15 seconds. */
export function RestTimer() {
  const rest = useRest();
  const [now, setNow] = useState(Date.now());
  const rang = useRef<number | null>(null);

  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    const wake = () => setNow(Date.now());
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [rest]);

  const left = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;
  const done = !!rest && left === 0;

  useEffect(() => {
    if (!rest) return;
    if (done && rang.current !== rest.end) {
      rang.current = rest.end;
      if (document.visibilityState === 'visible' && now - rest.end < 5000) chime();
      const t = setTimeout(stopRest, 8000);
      return () => clearTimeout(t);
    }
  }, [done, rest, now]);

  useEffect(() => {
    document.documentElement.classList.toggle('has-timer', !!rest);
  }, [rest]);

  if (!rest) return null;
  const frac = rest.total ? Math.min(1, Math.max(0, (rest.end - now) / (rest.total * 1000))) : 0;
  const R = 15,
    C = 2 * Math.PI * R;
  return (
    <div className={'resttimer' + (done ? ' done' : '')} role="timer" aria-live={done ? 'assertive' : 'off'}>
      <svg className="ring" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r={R} className="ringbg" />
        <circle cx="18" cy="18" r={R} className="ringfg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
      </svg>
      <div className="restmain">
        {done ? (
          <b>Rest done</b>
        ) : (
          <>
            <b className="num">{mmss(left)}</b>
            <span>
              <IconTimer /> Rest
            </span>
          </>
        )}
      </div>
      {!done && (
        <>
          <button onClick={() => addRest(-15)} aria-label="15 seconds less">
            −15
          </button>
          <button onClick={() => addRest(15)} aria-label="15 seconds more">
            +15
          </button>
        </>
      )}
      <button className="restx" onClick={stopRest} aria-label={done ? 'Close rest timer' : 'Stop rest timer'}>
        {done ? 'OK' : 'Skip'}
      </button>
    </div>
  );
}
