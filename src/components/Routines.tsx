import { useMemo, useState } from 'react';
import { Sheet } from './Sheet';
import { IconCheck, IconPlus, IconRight } from './Icons';
import { toast } from './Toast';
import { deleteTemplate, saveTemplate, useDay, useStore, workoutHistory } from '../lib/store';
import { uid } from '../lib/num';
import { dayTitle, today } from '../lib/date';
import { workoutSummary } from '../lib/summary';
import { AddWorkout, KIND_LABEL, KindIcon, logWorkout } from '../screens/Workouts';
import type { Template, TemplateStep } from '../lib/types';

const same = (a: { name: string; kind: string }, b: { name: string; kind: string }) => a.kind === b.kind && a.name.toLowerCase() === b.name.toLowerCase();

/** Saved routines like "Push day": start one, and last time's numbers are filled in. */
export function Routines({ day }: { day: string }) {
  const templates = useStore((s) => s.templates);
  const [open, setOpen] = useState<Template | null>(null);
  const [making, setMaking] = useState<Template | 'new' | null>(null);

  return (
    <>
      <div className="routines" role="group" aria-label="Routines">
        {templates.map((t) => (
          <button key={t.id} className="routine" onClick={() => setOpen(t)}>
            {t.name}
            <small>{t.steps.length}</small>
          </button>
        ))}
        <button className="routine add" onClick={() => setMaking('new')}>
          <IconPlus /> {templates.length ? 'Routine' : 'Save a routine'}
        </button>
      </div>
      {open && (
        <RoutineSheet
          day={day}
          t={templates.find((x) => x.id === open.id) ?? open}
          onEdit={(t) => (setOpen(null), setMaking(t))}
          onClose={() => setOpen(null)}
        />
      )}
      {making && <MakeRoutine day={day} edit={making === 'new' ? null : making} onClose={() => setMaking(null)} />}
    </>
  );
}

function RoutineSheet({ day, t, onEdit, onClose }: { day: string; t: Template; onEdit: (t: Template) => void; onClose: () => void }) {
  const d = useDay(day);
  const history = useMemo(workoutHistory, [d]);
  const [step, setStep] = useState<TemplateStep | null>(null);
  const last = (s: TemplateStep) => history.find((w) => same(w, s));
  const done = (s: TemplateStep) => d.workouts.some((w) => same(w, s));
  const left = t.steps.filter((s) => !done(s));
  const ready = left.filter((s) => last(s));

  const logAll = () => {
    let n = 0;
    for (const s of ready) {
      const w = last(s)!;
      if (logWorkout(day, { ...w, id: uid(), ts: Date.now() + n }, true) === 'ok') n++;
    }
    toast(n ? `Logged ${n} ${n === 1 ? 'exercise' : 'exercises'} from ${t.name}` : 'That didn\u2019t save. Try again.');
  };

  if (step) return <AddWorkout day={day} start={step} onClose={() => setStep(null)} />;

  return (
    <Sheet
      title={t.name}
      onClose={onClose}
      tall
      left={
        <button className="textbtn" onClick={onClose}>
          Done
        </button>
      }
      right={
        <button className="textbtn" onClick={() => onEdit(t)}>
          Edit
        </button>
      }
    >
      <div className="stack">
        <p className="hint">Tap an exercise to change the numbers before you log it. Numbers are from the last time you did each one.</p>
        <div className="list">
          {t.steps.map((s, i) => {
            const w = last(s);
            const ok = done(s);
            return (
              <button key={i} className="rowbtn" onClick={() => setStep(s)}>
                <span className={'kindmark' + (ok ? ' done' : '')}>{ok ? <IconCheck /> : <KindIcon k={s.kind} />}</span>
                <div className="rowmain">
                  <p>{s.name}</p>
                  <small>
                    {ok
                      ? `Logged ${day === today() ? 'today' : 'on ' + dayTitle(day)}`
                      : w
                        ? `Last time: ${workoutSummary(w)}`
                        : `${KIND_LABEL[s.kind]}, no numbers yet`}
                  </small>
                </div>
                <IconRight className="chev" />
              </button>
            );
          })}
        </div>
        {left.length === 0 ? (
          <p className="notice">You’ve logged everything in {t.name}. Nice work.</p>
        ) : (
          <button className="btn primary wide" disabled={!ready.length} onClick={logAll}>
            {ready.length === left.length ? `Log all ${left.length} as last time` : `Log ${ready.length} with last time’s numbers`}
          </button>
        )}
      </div>
    </Sheet>
  );
}

function MakeRoutine({ day, edit, onClose }: { day: string; edit: Template | null; onClose: () => void }) {
  const d = useDay(day);
  const history = useMemo(workoutHistory, []);
  const [name, setName] = useState(edit?.name ?? '');
  const [steps, setSteps] = useState<TemplateStep[]>(() => {
    if (edit) return edit.steps;
    const seen: TemplateStep[] = [];
    for (const w of d.workouts) if (!seen.some((s) => same(s, w))) seen.push({ kind: w.kind, name: w.name });
    return seen;
  });
  const [armed, setArmed] = useState(false);
  const pool = history.filter((w) => !steps.some((s) => same(s, w))).slice(0, 24);
  const ok = name.trim() && steps.length;

  return (
    <Sheet title={edit ? 'Edit routine' : 'New routine'} onClose={onClose} tall>
      <div className="stack">
        <label className="field">
          <span>Name</span>
          <input className="input" value={name} placeholder="Push day" maxLength={40} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="grouplabel" style={{ marginTop: 4 }}>
          In this routine
        </div>
        {steps.length ? (
          <div className="list">
            {steps.map((s, i) => (
              <div className="row" key={s.kind + s.name}>
                <span className="kindmark">
                  <KindIcon k={s.kind} />
                </span>
                <div className="rowmain">
                  <p>{s.name}</p>
                  <small>{KIND_LABEL[s.kind]}</small>
                </div>
                <div className="stepctl">
                  <button aria-label={`Move ${s.name} up`} disabled={i === 0} onClick={() => setSteps((x) => swap(x, i, i - 1))}>
                    ↑
                  </button>
                  <button aria-label={`Remove ${s.name}`} onClick={() => setSteps((x) => x.filter((_, j) => j !== i))}>
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="hint">Tap exercises below to add them, in the order you do them.</p>
        )}
        {pool.length > 0 && (
          <>
            <div className="grouplabel" style={{ marginTop: 4 }}>
              Add an exercise you’ve done
            </div>
            <div className="chips wrap">
              {pool.map((w) => (
                <button key={w.kind + w.name} className="chip" onClick={() => setSteps((x) => [...x, { kind: w.kind, name: w.name }].slice(0, 30))}>
                  <IconPlus /> {w.name}
                </button>
              ))}
            </div>
          </>
        )}
        {!history.length && <p className="hint">Log a workout first, and its exercises show up here to pick from.</p>}
        <button
          className="btn primary wide"
          disabled={!ok}
          onClick={() => {
            const r = saveTemplate({ id: edit?.id ?? uid(), name: name.trim().slice(0, 40), steps });
            toast(r === 'ok' ? `Saved ${name.trim()}` : 'That didn\u2019t save. Try again.');
            if (r === 'ok') onClose();
          }}
        >
          Save routine
        </button>
        {edit && (
          <button
            className="btn quiet wide"
            style={{ color: armed ? '#fff' : 'var(--danger)', background: armed ? 'var(--danger)' : undefined }}
            onClick={() => {
              if (!armed) return setArmed(true);
              deleteTemplate(edit.id);
              toast(`Deleted ${edit.name}`);
              onClose();
            }}
          >
            {armed ? 'Tap to delete' : 'Delete routine'}
          </button>
        )}
      </div>
    </Sheet>
  );
}

const swap = <T,>(a: T[], i: number, j: number) => {
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
};
