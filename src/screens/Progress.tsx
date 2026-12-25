import { useMemo, useState } from 'react';
import { IconRight } from '../components/Icons';
import { Seg } from '../components/Controls';
import { LineChart } from '../components/LineChart';
import { useStore } from '../lib/store';
import { blankDay } from '../lib/storage';
import { dayTotals, fmt, r0, r1 } from '../lib/num';
import { shiftDay, shortDay, today } from '../lib/date';
import { foodStreak, gymStreak } from '../lib/streaks';
import { Recap } from '../components/Recap';
import { mondayOf, weekStats } from '../lib/recap';
import { exerciseSeries, graphableExercises, weightSeries, weightTrend, type Point } from '../lib/progress';

type Range = '30' | '90' | '365' | 'all';
const RANGES: { v: Range; label: string }[] = [
  { v: '30', label: '1 month' },
  { v: '90', label: '3 months' },
  { v: '365', label: '1 year' },
  { v: 'all', label: 'All' }
];

const delta = (pts: Point[]) => (pts.length >= 2 ? r1(pts[pts.length - 1].v - pts[0].v) : null);
const signed = (x: number) => (x > 0 ? '+' : x < 0 ? '\u2212' : '\u00b1') + Math.abs(x).toLocaleString();

export function Progress({ openDay }: { openDay: (d: string) => void }) {
  const days = useStore((s) => s.days);
  const goals = useStore((s) => s.settings.goals);
  const [range, setRange] = useState<Range>('90');
  const t = today();
  const from = range === 'all' ? '0000-00-00' : shiftDay(t, -Number(range) + 1);

  const weights = useMemo(() => weightSeries(days, from), [days, from]);
  const trend = useMemo(() => weightTrend(days, from), [days, from]);
  const exercises = useMemo(() => graphableExercises(days), [days]);
  const [picked, setPicked] = useState<string | null>(null);
  const ex = exercises.find((e) => e.name.toLowerCase() === picked?.toLowerCase()) ?? exercises[0];
  const series = useMemo(() => (ex ? exerciseSeries(days, ex.name, from) : null), [days, ex, from]);

  const wd = delta(trend.length >= 2 ? trend : weights);
  const sd = series ? delta(series.points) : null;

  // Last two weeks, for the day-by-day list
  const n = 14;
  const rows = Array.from({ length: n }, (_, i) => {
    const date = shiftDay(t, -i);
    const d = days[date] ?? blankDay(date);
    return { date, d, tt: dayTotals(d) };
  });
  const logged = rows.filter((r) => r.d.foods.length);
  const avgCal = logged.length ? logged.reduce((a, r) => a + r.tt.cal, 0) / logged.length : 0;
  const avgP = logged.length ? logged.reduce((a, r) => a + r.tt.p, 0) / logged.length : 0;
  const active = rows.filter((r) => r.d.workouts.length).length;
  const max = Math.max(goals.cal ?? 0, ...rows.map((r) => r.tt.cal), 1);
  const wk = useMemo(() => weekStats(days, mondayOf(today())), [days]);
  const [recap, setRecap] = useState<string | null>(null);
  const fs = foodStreak(days);
  const gs = gymStreak(days);

  return (
    <>
      <header className="band">
        <div className="bandtop">
          <h1>Progress</h1>
        </div>
        <div style={{ marginTop: 12 }}>
          <Seg label="Graph range" value={range} onChange={setRange} options={RANGES} />
        </div>
      </header>

      <section className="section">
        <div className="streaks">
          <div className={'streak' + (fs.count ? ' on' : '')}>
            <b>{fs.count}</b>
            <span>{fs.count === 1 ? 'day' : 'days'} of food logged in a row</span>
            <small>{!fs.count ? 'Log a meal to start one' : fs.today ? 'Today counts' : 'Log something today to keep it'}</small>
          </div>
          <div className={'streak' + (gs.count ? ' on' : '')}>
            <b>{gs.count}</b>
            <span>{gs.count === 1 ? 'week' : 'weeks'} in a row with a workout</span>
            <small>{!gs.count ? 'Log a workout to start one' : gs.thisWeek ? 'This week counts' : 'Work out this week to keep it'}</small>
          </div>
        </div>
      </section>

      <section className="section" style={{ marginTop: 10 }}>
        <div className="list">
          <button className="rowbtn recaprow" onClick={() => setRecap(mondayOf(today()))}>
            <div className="rowmain">
              <p>Weekly recap</p>
              <small>
                This week: <b>{wk.workoutDays}</b> {wk.workoutDays === 1 ? 'day' : 'days'} trained, <b>{wk.prs.length}</b> {wk.prs.length === 1 ? 'PR' : 'PRs'}
                {wk.foodDays ? (
                  <>
                    , <b>{fmt(wk.avgCal)}</b> cal a day
                  </>
                ) : null}
              </small>
            </div>
            <IconRight className="chev" />
          </button>
        </div>
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Body weight</h2>
          {wd != null && <span className="change">{signed(wd)} lb</span>}
        </div>
        <div className="card">
          {weights.length ? (
            <LineChart points={weights} trend={trend} unit="lb" label="Body weight" />
          ) : (
            <p className="chartempty">Add your body weight on the Today tab, and this graph starts with your first entry.</p>
          )}
        </div>
        {weights.length >= 2 && (
          <p className="hint">The red line is your trend, which smooths out day-to-day water weight. The gray dots are your weigh-ins.</p>
        )}
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Strength</h2>
          {sd != null && (
            <span className={'change' + (sd > 0 ? ' up' : '')}>
              {signed(sd)} {series?.weighted ? 'lb' : 'reps'}
            </span>
          )}
        </div>
        <div className="card">
          {ex && series ? (
            <>
              <div className="chips" role="group" aria-label="Exercise">
                {exercises.map((e) => (
                  <button key={e.name} className="chip" aria-pressed={e.name === ex.name} onClick={() => setPicked(e.name)}>
                    {e.name}
                  </button>
                ))}
              </div>
              {series.points.length ? (
                <LineChart points={series.points} unit={series.weighted ? 'lb' : 'reps'} label={`${ex.name} progress`} />
              ) : (
                <p className="chartempty">No {ex.name} in this range. Try a longer range.</p>
              )}
            </>
          ) : (
            <p className="chartempty">Log a strength or bodyweight exercise on the Workouts tab, and its graph shows up here.</p>
          )}
        </div>
        {ex && series?.points.length ? (
          <p className="hint">
            {series.weighted
              ? 'Each point is your estimated 1-rep max from that day\u2019s best set, so more reps at the same weight count too.'
              : 'Each point is your total reps that day.'}{' '}
            Drag across a graph to see each day.
          </p>
        ) : null}
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Last 2 weeks</h2>
        </div>
        <div className="statrow">
          <div>
            <b className="num">{logged.length ? fmt(avgCal) : '\u2013'}</b>avg cal
          </div>
          <div>
            <b className="num">{logged.length ? r0(avgP) + ' g' : '\u2013'}</b>
            avg protein
          </div>
          <div>
            <b className="num">{active}</b>
            {active === 1 ? 'workout day' : 'workout days'}
          </div>
        </div>
        <p className="hint" style={{ marginBottom: 10 }}>
          Averages count only the days with food logged.
        </p>
      </section>
      <section className="section" style={{ marginTop: 0 }}>
        <div className="list">
          {rows.map(({ date, d, tt }) => {
            const none = !d.foods.length && !d.workouts.length && d.weight == null;
            return none ? (
              <button key={date} className="rowbtn histrow quiet" onClick={() => openDay(date)}>
                <div className="rowmain">
                  <p>{date === t ? 'Today' : shortDay(date)}</p>
                </div>
                <small style={{ color: 'var(--faint)', fontSize: 14 }}>Nothing logged</small>
                <IconRight className="chev" />
              </button>
            ) : (
              <button key={date} className="rowbtn histrow" onClick={() => openDay(date)}>
                <div className="rowmain">
                  <p>{date === t ? 'Today' : shortDay(date)}</p>
                  <small>
                    {[
                      d.foods.length ? `${r0(tt.p)} g protein` : 'No food logged',
                      tt.lift ? `${fmt(tt.lift)} lb` : '',
                      tt.minutes ? `${fmt(tt.minutes)} min` : '',
                      d.weight ? `${d.weight} lb body` : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                  {d.foods.length > 0 && (
                    <div className="bar">
                      <i style={{ width: (tt.cal / max) * 100 + '%' }} />
                    </div>
                  )}
                </div>
                <div className="rowend">
                  {d.foods.length ? fmt(tt.cal) : '–'}
                  <small>cal</small>
                </div>
                <IconRight className="chev" />
              </button>
            );
          })}
        </div>
      </section>
      {recap && <Recap start={recap} onClose={() => setRecap(null)} />}
    </>
  );
}
