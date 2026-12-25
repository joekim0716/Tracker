import { useState } from 'react';
import { BARS, loadBar, platesFor, saveBar } from '../lib/plates';
import { fmt } from '../lib/num';

const BAR_LABEL = (b: number) => (b ? `${b} lb bar` : 'no bar');

/** Shows which plates go on each side of the bar for the weight typed in. */
export function Plates({ weight }: { weight: number }) {
  const [bar, setBar] = useState(loadBar);
  const r = platesFor(weight, bar);
  const next = () => {
    const b = BARS[(BARS.indexOf(bar) + 1) % BARS.length];
    setBar(b);
    saveBar(b);
  };
  return (
    <div className="plates" aria-live="polite">
      <div className="plates-row">
        <span className="plates-lead">Each side</span>
        {r ? (
          <span className="plates-list">
            {r.side.map((p, i) => (
              <span key={i} className="plate" data-w={p} style={{ height: 14 + Math.min(p, 45) * 0.5 }}>
                {fmt(p)}
              </span>
            ))}
          </span>
        ) : (
          <span className="plates-none">{bar ? `Just the bar, or less` : 'Type a weight'}</span>
        )}
        <button className="plates-bar" onClick={next} aria-label={`Bar: ${BAR_LABEL(bar)}. Tap to change.`}>
          {BAR_LABEL(bar)}
        </button>
      </div>
      {r && Math.abs(r.made - weight) > 0.05 && <p className="hint">Closest you can load is {fmt(r.made)} lb.</p>}
    </div>
  );
}
