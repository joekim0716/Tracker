import { useMemo, useState } from 'react';
import { DayNav } from '../components/DayNav';
import { Sheet } from '../components/Sheet';
import { Field, Seg, Stepper } from '../components/Controls';
import { IconBody, IconCardio, IconOther, IconPlus, IconStrength } from '../components/Icons';
import { toast } from '../components/Toast';
import { useCountUp } from '../components/hooks';
import { addWorkout, allDays, allSettings, removeWorkout, useDay, useStore, workoutHistory } from '../lib/store';
import { bestBefore, isPR, prKind, prValue } from '../lib/pr';
import { startRest } from '../lib/rest';
import { celebrate } from '../components/Celebrate';
import { Plates } from '../components/Plates';
import { nextHint } from '../lib/nextweight';
import { dayTotals, fmt, liftTotal, num, r1, uid } from '../lib/num';
import { dayTitle, today } from '../lib/date';
import { workoutSummary } from '../lib/summary';
import type { TemplateStep, Workout, WorkoutKind } from '../lib/types';
import { Routines } from '../components/Routines';

export const KIND_LABEL: Record<WorkoutKind, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  bodyweight: 'Bodyweight',
  other: 'Other'
};
export const KindIcon = ({ k }: { k: WorkoutKind }) =>
  k === 'cardio' ? <IconCardio /> : k === 'bodyweight' ? <IconBody /> : k === 'other' ? <IconOther /> : <IconStrength />;

const SUGGEST: Record<WorkoutKind, string[]> = {
  strength: ['Bench press', 'Squat', 'Deadlift', 'Overhead press', 'Barbell row', 'Lat pulldown', 'Bicep curl', 'Leg press'],
  cardio: ['Treadmill', 'Run', 'Walk', 'Bike', 'Elliptical', 'Rowing', 'Stair climber', 'Jump rope', 'Swim'],
  bodyweight: ['Push-ups', 'Pull-ups', 'Dips', 'Sit-ups', 'Squats', 'Lunges', 'Burpees'],
  other: ['Boxing', 'Basketball', 'Yoga', 'Stretching', 'Plank', 'Hike', 'Sports']
};

const t1 = (x?: number) => String(r1(num(x)));

export { workoutSummary };
const workoutEnd = (w: Workout) => {
  const lb = liftTotal(w);
  if (lb) return [fmt(lb), 'lb'];
  if (num(w.distance) && w.kind === 'cardio') return [t1(w.distance), 'mi'];
  if (num(w.minutes)) return [t1(w.minutes), 'min'];
  if (w.kind === 'bodyweight') return [fmt(num(w.sets) * num(w.reps)), 'reps'];
  return ['', ''];
};

/** Saves a workout, then cheers a new personal record and starts the rest timer. */
export const logWorkout = (date: string, w: Workout, quiet = false) => {
  const before = prKind(w) ? bestBefore(allDays(), w, date) : null;
  const r = addWorkout(date, w);
  if (r !== 'ok') {
    toast('That didn\u2019t save. Try again.');
    return r;
  }
  if (quiet) return r;
  const v = prValue(w);
  if (prKind(w) && before != null && v > before + 0.4) {
    const kind = prKind(w);
    celebrate(
      'New personal best!',
      kind === 'max'
        ? `${w.name}: ${fmt(num(w.weight))} lb × ${fmt(num(w.reps))}, est. max ${fmt(v)} lb (+${fmt(v - before)})`
        : `${w.name}: ${fmt(v)} reps in a set (+${fmt(v - before)})`
    );
  } else {
    const lb = liftTotal(w);
    toast(lb ? `Added ${w.name}: ${fmt(lb)} lb` : `Added ${w.name}`);
  }
  const rest = allSettings().restSeconds;
  if (prKind(w) && rest > 0) startRest(rest);
  return r;
};

export function Workouts({ day, setDay }: { day: string; setDay: (d: string) => void }) {
  const d = useDay(day);
  const days = useStore((s) => s.days);
  const t = dayTotals(d);
  // Lead with pounds lifted, or with minutes on a day of only cardio and other work.
  const byTime = t.lift === 0 && t.minutes > 0;
  const hero = useCountUp(byTime ? t.minutes : t.lift);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Workout | null>(null);

  return (
    <>
      <header className="band">
        <DayNav day={day} setDay={setDay} />
        <div className="hero">
          <b>{fmt(hero)}</b>
          <span>{byTime ? 'minutes' : 'lb lifted'}</span>
        </div>
        <div className="bandstats">
          {byTime ? (
            <div>
              <b>{fmt(t.lift)}</b>lb lifted
            </div>
          ) : (
            <div>
              <b>{fmt(t.minutes)}</b>minutes
            </div>
          )}
          <div>
            <b>{t1(t.miles)}</b>miles
          </div>
          <div>
            <b>{t.workouts}</b>
            {t.workouts === 1 ? 'exercise' : 'exercises'}
          </div>
        </div>
        <button className="bandbtn" onClick={() => setAdding(true)}>
          <IconPlus /> Add workout
        </button>
      </header>

      <section className="section">
        <Routines day={day} />
        <div className="sechead">
          <h2>Workouts</h2>
        </div>
        {d.workouts.length ? (
          <div className="list">
            {[...d.workouts].reverse().map((w) => {
              const [v, unit] = workoutEnd(w);
              return (
                <button key={w.id} className="rowbtn" onClick={() => setOpen(w)}>
                  <span className="kindmark">
                    <KindIcon k={w.kind} />
                  </span>
                  <div className="rowmain">
                    <p>
                      {w.name}
                      {isPR(days, w, day) && <span className="prbadge">PR</span>}
                    </p>
                    <small>{workoutSummary(w) || KIND_LABEL[w.kind]}</small>
                  </div>
                  {v && (
                    <div className="rowend">
                      {v}
                      <small>{unit}</small>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="empty">No workouts logged {day === today() ? 'today' : 'on this day'} yet.</p>
        )}
      </section>

      {adding && <AddWorkout day={day} onClose={() => setAdding(false)} />}
      {open && <WorkoutDetail day={day} w={open} onClose={() => setOpen(null)} />}
    </>
  );
}

type Form = {
  name: string;
  weight: string;
  sets: string;
  reps: string;
  minutes: string;
  distance: string;
  speed: string;
  incline: string;
  note: string;
};
const blank: Form = {
  name: '',
  weight: '',
  sets: '3',
  reps: '10',
  minutes: '',
  distance: '',
  speed: '',
  incline: '',
  note: ''
};
const fromWorkout = (w: Workout): Form => ({
  name: w.name,
  weight: w.weight ? t1(w.weight) : '',
  sets: w.sets ? t1(w.sets) : '3',
  reps: w.reps ? t1(w.reps) : '10',
  minutes: w.minutes ? t1(w.minutes) : '',
  distance: w.distance ? t1(w.distance) : '',
  speed: w.speed ? t1(w.speed) : '',
  incline: w.incline ? t1(w.incline) : '',
  note: w.note ?? ''
});

export function AddWorkout({ day, onClose, start }: { day: string; onClose: () => void; start?: TemplateStep }) {
  const history = useMemo(workoutHistory, []);
  const [kind, setKind] = useState<WorkoutKind>(() => start?.kind ?? history[0]?.kind ?? 'strength');
  const [f, setF] = useState<Form>(() => {
    if (!start) return blank;
    const last = history.find((w) => w.name.toLowerCase() === start.name.toLowerCase() && w.kind === start.kind);
    return last ? fromWorkout(last) : { ...blank, name: start.name };
  });
  const set = (k: keyof Form) => (v: string) => setF((o) => ({ ...o, [k]: v }));

  const used = history.filter((w) => w.kind === kind).map((w) => w.name);
  const names = [...used, ...SUGGEST[kind].filter((s) => !used.some((u) => u.toLowerCase() === s.toLowerCase()))].slice(0, 14);
  const pickName = (n: string) => {
    const last = history.find((w) => w.name.toLowerCase() === n.toLowerCase() && w.kind === kind);
    setF(last ? fromWorkout(last) : { ...blank, name: n });
  };

  const allDaysNow = useStore((st) => st.days);
  const hint = useMemo(() => (kind === 'strength' ? nextHint(allDaysNow, f.name, day) : null), [allDaysNow, f.name, kind, day]);

  const ok =
    f.name.trim() && (kind === 'strength' || kind === 'bodyweight' ? num(f.sets) && num(f.reps) : kind === 'cardio' ? num(f.minutes) || num(f.distance) : true);

  const save = () => {
    if (!ok) return;
    const w: Workout = {
      id: uid(),
      kind,
      name: f.name.trim().slice(0, 60),
      ts: Date.now()
    };
    const n = (s: string) => (num(s) ? r1(num(s)) : undefined);
    if (kind === 'strength' || kind === 'bodyweight')
      Object.assign(w, {
        weight: n(f.weight),
        sets: n(f.sets),
        reps: n(f.reps)
      });
    if (kind === 'cardio')
      Object.assign(w, {
        minutes: n(f.minutes),
        distance: n(f.distance),
        speed: n(f.speed),
        incline: n(f.incline)
      });
    if (kind === 'other')
      Object.assign(w, {
        minutes: n(f.minutes),
        note: f.note.trim().slice(0, 200) || undefined
      });
    if (logWorkout(day, w) === 'ok') onClose();
  };

  return (
    <Sheet title="Add workout" onClose={onClose} tall>
      <div className="stack">
        <Seg
          label="Kind of workout"
          value={kind}
          onChange={(k) => {
            setKind(k);
            setF(blank);
          }}
          options={(Object.keys(KIND_LABEL) as WorkoutKind[]).map((v) => ({
            v,
            label: KIND_LABEL[v]
          }))}
        />
        <div className="pane stack" key={kind}>
          <Field label="Exercise">
            <input
              className="input"
              value={f.name}
              autoComplete="off"
              enterKeyHint="next"
              placeholder={SUGGEST[kind][0]}
              onChange={(e) => set('name')(e.target.value.slice(0, 60))}
            />
          </Field>
          <div className="chips" role="group" aria-label="Pick an exercise">
            {names.map((n) => (
              <button key={n} className="chip" aria-pressed={f.name.toLowerCase() === n.toLowerCase()} onClick={() => pickName(n)}>
                {n}
              </button>
            ))}
          </div>

          {(kind === 'strength' || kind === 'bodyweight') && (
            <>
              <Field label={kind === 'strength' ? 'Weight (lb)' : 'Added weight (lb), if any'}>
                <Stepper label="pounds" value={f.weight} onChange={set('weight')} step={5} />
              </Field>
              {kind === 'strength' && hint && (
                <div className="nexthint">
                  <p>
                    Last time {fmt(hint.lastWeight)} lb × {fmt(hint.lastReps)}.{' '}
                    {hint.bump
                      ? `You matched your reps, so try ${fmt(hint.weight)} lb for ${fmt(hint.reps)}.`
                      : `Try ${fmt(hint.weight)} lb for ${fmt(hint.reps)} reps.`}
                  </p>
                  {(String(hint.weight) !== f.weight || String(hint.reps) !== f.reps) && (
                    <button className="addpill" onClick={() => setF((o) => ({ ...o, weight: String(hint.weight), reps: String(hint.reps) }))}>
                      Use
                    </button>
                  )}
                </div>
              )}
              {kind === 'strength' && num(f.weight) > 0 && <Plates weight={num(f.weight)} />}
              <div className="grid2">
                <Field label="Sets">
                  <Stepper label="sets" value={f.sets} onChange={set('sets')} decimal={false} />
                </Field>
                <Field label="Reps">
                  <Stepper label="reps" value={f.reps} onChange={set('reps')} decimal={false} />
                </Field>
              </div>
            </>
          )}

          {kind === 'cardio' && (
            <>
              <div className="grid2">
                <Field label="Minutes">
                  <Stepper label="minutes" value={f.minutes} onChange={set('minutes')} step={5} />
                </Field>
                <Field label="Distance (mi)">
                  <Stepper label="miles" value={f.distance} onChange={set('distance')} step={0.25} />
                </Field>
                <Field label="Speed (mph)">
                  <Stepper label="speed" value={f.speed} onChange={set('speed')} step={0.5} placeholder="–" />
                </Field>
                <Field label="Incline (%)">
                  <Stepper label="incline" value={f.incline} onChange={set('incline')} step={0.5} placeholder="–" />
                </Field>
              </div>
              <p className="hint">Fill in minutes or distance, or both. Speed and incline are optional.</p>
            </>
          )}

          {kind === 'other' && (
            <>
              <Field label="Minutes">
                <Stepper label="minutes" value={f.minutes} onChange={set('minutes')} step={5} />
              </Field>
              <Field label="Note">
                <textarea
                  className="input"
                  value={f.note}
                  placeholder="Rounds, laps, how it felt…"
                  onChange={(e) => set('note')(e.target.value.slice(0, 200))}
                />
              </Field>
            </>
          )}

          {(kind === 'strength' || kind === 'bodyweight') && num(f.weight) > 0 && num(f.sets) > 0 && num(f.reps) > 0 && (
            <p className="hint">That’s {fmt(num(f.weight) * num(f.sets) * num(f.reps))} lb in total.</p>
          )}
          <button className="btn primary wide" disabled={!ok} onClick={save}>
            Add to {day === today() ? 'Today' : dayTitle(day)}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function WorkoutDetail({ day, w, onClose }: { day: string; w: Workout; onClose: () => void }) {
  const [armed, setArmed] = useState(false);
  const lb = liftTotal(w);
  return (
    <Sheet title={KIND_LABEL[w.kind]} onClose={onClose}>
      <div className="stack">
        <div className="foodtitle">
          <h3>{w.name}</h3>
          <p>{dayTitle(day)}</p>
        </div>
        <p style={{ fontSize: 17 }}>{workoutSummary(w)}</p>
        {lb > 0 && <p className="hint">{fmt(lb)} lb in total.</p>}
        <div className="grid2">
          <button
            className="btn quiet"
            onClick={() => {
              logWorkout(today(), { ...w, id: uid(), ts: Date.now() });
              onClose();
            }}
          >
            Do again today
          </button>
          <button
            className="btn quiet"
            style={{
              color: armed ? '#fff' : 'var(--danger)',
              background: armed ? 'var(--danger)' : undefined
            }}
            onClick={() => {
              if (!armed) return setArmed(true);
              removeWorkout(day, w.id);
              toast('Deleted');
              onClose();
            }}
          >
            {armed ? 'Tap to delete' : 'Delete'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
