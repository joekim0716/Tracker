import { useMemo, useState } from 'react';
import { Sheet } from './Sheet';
import { IconLeft, IconRight } from './Icons';
import { useStore } from '../lib/store';
import { mondayOf, weekStats } from '../lib/recap';
import { fmt, r1 } from '../lib/num';
import { shiftDay, toDate, today } from '../lib/date';

const md = (s: string) => toDate(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const weekLabel = (start: string) => {
  const thisMon = mondayOf(today());
  if (start === thisMon) return 'This week';
  if (start === shiftDay(thisMon, -7)) return 'Last week';
  return `${md(start)} to ${md(shiftDay(start, 6))}`;
};

/** A summary of one Monday-to-Sunday week: workouts, PRs, food and body weight. */
export function Recap({ start, onClose }: { start: string; onClose: () => void }) {
  const days = useStore((s) => s.days);
  const [week, setWeek] = useState(start);
  const s = useMemo(() => weekStats(days, week), [days, week]);
  const thisMon = mondayOf(today());
  const wd = s.weightFrom != null && s.weightTo != null ? r1(s.weightTo - s.weightFrom) : null;

  return (
    <Sheet
      title="Weekly recap"
      onClose={onClose}
      tall
      left={
        <button className="textbtn" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="stack">
        <div className="recapnav">
          <button className="iconbtn quiet" aria-label="Week before" onClick={() => setWeek(shiftDay(week, -7))}>
            <IconLeft />
          </button>
          <div>
            <h3>{weekLabel(week)}</h3>
            <small>
              {md(s.start)} to {md(s.end)}
            </small>
          </div>
          <button className="iconbtn quiet" aria-label="Week after" disabled={week >= thisMon} onClick={() => setWeek(shiftDay(week, 7))}>
            <IconRight />
          </button>
        </div>

        {!s.workoutDays && !s.foodDays && s.weightTo == null ? (
          <p className="notice">Nothing was logged this week.</p>
        ) : (
          <>
            <div className="grouplabel" style={{ marginTop: 4 }}>
              Training
            </div>
            <div className="tiles">
              <Tile v={fmt(s.workoutDays)} label={s.workoutDays === 1 ? 'day trained' : 'days trained'} />
              <Tile v={fmt(s.prs.length)} label={s.prs.length === 1 ? 'new PR' : 'new PRs'} on={s.prs.length > 0} />
              {s.lb > 0 && <Tile v={fmt(s.lb)} label="lb lifted" />}
              {s.minutes > 0 && <Tile v={fmt(s.minutes)} label="minutes of cardio and more" />}
              {s.miles > 0 && <Tile v={String(r1(s.miles))} label="miles" />}
            </div>
            {s.prs.length > 0 && (
              <div className="list">
                {s.prs.slice(0, 8).map((p, i) => (
                  <div className="row" key={i}>
                    <div className="rowmain">
                      <p>{p.name}</p>
                      <small>{p.text}</small>
                    </div>
                    <span className="prbadge">PR</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grouplabel">Food and body</div>
            <div className="tiles">
              <Tile v={s.foodDays ? fmt(s.avgCal) : '–'} label="average calories" />
              <Tile v={s.foodDays ? `${fmt(s.avgP)} g` : '–'} label="average protein" />
              <Tile v={`${s.foodDays} of 7`} label="days with food logged" />
              {wd != null ? (
                <Tile v={`${wd > 0 ? '+' : ''}${wd} lb`} label="body weight change" />
              ) : s.weightTo != null ? (
                <Tile v={`${s.weightTo} lb`} label="body weight" />
              ) : null}
              {s.avgWater > 0 && <Tile v={String(r1(s.avgWater))} label="cups of water a day" />}
            </div>
            <p className="hint">Averages count only the days you logged food.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}

function Tile({ v, label, on }: { v: string; label: string; on?: boolean }) {
  return (
    <div className={'tile' + (on ? ' on' : '')}>
      <b>{v}</b>
      <span>{label}</span>
    </div>
  );
}
