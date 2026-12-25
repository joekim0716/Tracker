import { useState } from 'react';
import { DayNav } from '../components/DayNav';
import { AddFood } from '../components/AddFood';
import { Sheet } from '../components/Sheet';
import { Stepper } from '../components/Controls';
import { IconMinus, IconPlus, IconRight, IconSpark } from '../components/Icons';
import { WhatToEat } from '../components/WhatToEat';
import { hasGoals } from '../lib/suggest';
import { toast } from '../components/Toast';
import { useCountUp } from '../components/hooks';
import { addFood, removeFood, saveMeal, setWater, setWeight, useDay, useStore } from '../lib/store';
import { dayTotals, fmt, itemTotals, num, r0, r1, uid } from '../lib/num';
import { timeNow, today, dayTitle } from '../lib/date';
import type { FoodEntry } from '../lib/types';

const pct = (v: number, g?: number) => (g ? Math.min(100, (v / g) * 100) : 0);

export function Today({ day, setDay, onGoals }: { day: string; setDay: (d: string) => void; onGoals: () => void }) {
  const d = useDay(day);
  const goals = useStore((s) => s.settings.goals);
  const t = dayTotals(d);
  const cal = useCountUp(t.cal);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<FoodEntry | null>(null);
  const [weighing, setWeighing] = useState(false);
  const [ideas, setIdeas] = useState(false);

  return (
    <>
      <header className="band">
        <DayNav day={day} setDay={setDay} />
        <div className="hero">
          <b>{fmt(cal)}</b>
          <span>{goals.cal ? `of ${fmt(goals.cal)} cal` : 'calories'}</span>
        </div>
        {goals.cal ? (
          <>
            <div className={'track' + (t.cal > goals.cal ? ' over' : '')}>
              <i
                style={{
                  width: pct(t.cal, goals.cal) + '%',
                  background: 'var(--acc)'
                }}
              />
            </div>
            <Left v={t.cal} goal={goals.cal} unit="cal" big />
          </>
        ) : null}
        <div className="macros">
          {(
            [
              ['Protein', t.p, goals.p, 'var(--p)'],
              ['Carbs', t.c, goals.c, 'var(--c)'],
              ['Fat', t.f, goals.f, 'var(--f)']
            ] as const
          ).map(([label, v, g, color]) => (
            <div className="macro" key={label} style={{ ['--dot' as string]: color }}>
              <small>{label}</small>
              <strong>
                {r0(v)}
                <em>{g ? ` / ${r0(g)} g` : ' g'}</em>
              </strong>
              {g ? (
                <>
                  <div className={'track' + (v > g ? ' over' : '')}>
                    <i style={{ width: pct(v, g) + '%', background: color }} />
                  </div>
                  <Left v={v} goal={g} unit="g" />
                </>
              ) : null}
            </div>
          ))}
        </div>
        {!goals.cal && !goals.p && !goals.c && !goals.f && (
          <button className="goalhint" onClick={onGoals}>
            Set daily goals to see what’s left
            <IconRight />
          </button>
        )}
        {hasGoals(goals) && (
          <button className="ideabtn" onClick={() => setIdeas(true)}>
            <IconSpark /> What should I eat?
          </button>
        )}
        <button className="bandbtn" onClick={() => setAdding(true)}>
          <IconPlus /> Add food
        </button>
      </header>

      <section className="section">
        <div className="sechead">
          <h2>Food</h2>
          {d.foods.length > 0 && <span>{d.foods.length === 1 ? '1 item' : `${d.foods.length} items`}</span>}
        </div>
        {d.foods.length ? (
          <div className="list">
            {[...d.foods].reverse().map((e) => {
              const x = itemTotals(e.items);
              return (
                <button key={e.id} className="rowbtn" onClick={() => setOpen(e)}>
                  <div className="rowmain">
                    <p>{e.text}</p>
                    <small>{[e.time, `${r0(x.p)}p ${r0(x.c)}c ${r0(x.f)}f`].filter(Boolean).join(' · ')}</small>
                  </div>
                  <div className="rowend">
                    {fmt(x.cal)}
                    <small>cal</small>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="empty">Nothing logged {day === today() ? 'today' : 'on this day'} yet.</p>
        )}
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Body</h2>
        </div>
        <Water day={day} cups={d.water ?? 0} goal={goals.water} />
        <div className="list" style={{ marginTop: 10 }}>
          <button className="rowbtn" onClick={() => setWeighing(true)}>
            <div className="rowmain">
              <p>Body weight</p>
            </div>
            <div className="rowend">{d.weight ? `${d.weight} lb` : <span style={{ color: 'var(--faint)', fontWeight: 500 }}>Add</span>}</div>
            <IconRight className="chev" />
          </button>
        </div>
      </section>

      {adding && <AddFood day={day} onClose={() => setAdding(false)} />}
      {open && <FoodDetail day={day} e={open} onClose={() => setOpen(null)} />}
      {ideas && <WhatToEat day={day} onClose={() => setIdeas(false)} />}
      {weighing && <WeightSheet day={day} current={d.weight} onClose={() => setWeighing(false)} />}
    </>
  );
}

function FoodDetail({ day, e, onClose }: { day: string; e: FoodEntry; onClose: () => void }) {
  const [armed, setArmed] = useState(false);
  const x = itemTotals(e.items);
  const t = today();
  return (
    <Sheet title="Food" onClose={onClose}>
      <div className="stack">
        <div className="foodtitle">
          <h3>{e.text}</h3>
          <p>{[dayTitle(day), e.time].filter(Boolean).join(' at ')}</p>
        </div>
        <div className="list">
          {e.items.map((it, i) => (
            <div className="row" key={i}>
              <div className="rowmain">
                <p>{it.name}</p>
                <small>{[it.amount, `${r0(it.p)} g protein, ${r0(it.c)} g carbs, ${r0(it.f)} g fat`].filter(Boolean).join(' · ')}</small>
              </div>
              <div className="rowend">
                {fmt(it.cal)}
                <small>cal</small>
              </div>
            </div>
          ))}
        </div>
        {e.items.length > 1 && (
          <p className="hint">
            Total {fmt(x.cal)} cal, {r0(x.p)} g protein, {r0(x.c)} g carbs, {r0(x.f)} g fat.
          </p>
        )}
        {e.note && <p className="hint">{e.note}</p>}
        <button
          className="btn quiet wide"
          onClick={() => {
            const r = saveMeal({ id: uid(), name: e.text.slice(0, 60), items: e.items });
            toast(r === 'ok' ? `Saved as a meal. It’s under Add food › Meals.` : 'That didn\u2019t save. Try again.');
          }}
        >
          Save as a meal
        </button>
        <div className="grid2">
          <button
            className="btn quiet"
            onClick={() => {
              const r = addFood(t, {
                ...e,
                id: uid(),
                time: timeNow(),
                ts: Date.now()
              });
              toast(r === 'ok' ? `Added ${fmt(x.cal)} cal to Today` : 'That didn\u2019t save. Try again.');
              onClose();
            }}
          >
            Add again today
          </button>
          <button
            className="btn quiet"
            style={{
              color: armed ? '#fff' : 'var(--danger)',
              background: armed ? 'var(--danger)' : undefined
            }}
            onClick={() => {
              if (!armed) return setArmed(true);
              removeFood(day, e.id);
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

function WeightSheet({ day, current, onClose }: { day: string; current: number | null; onClose: () => void }) {
  const [v, setV] = useState(current ? String(current) : '');
  const save = () => {
    const w = num(v);
    const r = setWeight(day, w ? r1(w) : null);
    toast(r !== 'ok' ? 'That didn\u2019t save. Try again.' : w ? `Saved ${r1(w)} lb` : 'Cleared');
    onClose();
  };
  return (
    <Sheet
      title="Body weight"
      onClose={onClose}
      right={
        <button className="textbtn" style={{ fontWeight: 700 }} onClick={save}>
          Save
        </button>
      }
    >
      <div className="stack">
        <Stepper label="pounds" value={v} onChange={setV} step={0.2} placeholder="Pounds" />
        <p className="hint">In pounds, for {dayTitle(day) === 'Today' ? 'today' : dayTitle(day)}. Clear the number to remove it.</p>
      </div>
    </Sheet>
  );
}

/** How much is left before a goal, or how far past it, rounded to whole numbers. */
function Left({ v, goal, unit, big }: { v: number; goal: number; unit: string; big?: boolean }) {
  const diff = Math.round(goal - v);
  const over = diff < 0;
  const n = Math.abs(diff).toLocaleString();
  const u = unit === 'g' ? ' g' : ' cal';
  return (
    <p className={'left' + (big ? ' big' : '') + (over ? ' over' : diff === 0 ? ' even' : '')}>
      {diff === 0 ? (
        'Right on your goal'
      ) : (
        <>
          <b className="num">
            {n}
            {u}
          </b>{' '}
          {over ? 'over' : 'left'}
        </>
      )}
    </p>
  );
}

/** Tap a cup to log water. Cups are 8 oz. The goal is optional, set in Settings. */
function Water({ day, cups, goal }: { day: string; cups: number; goal?: number }) {
  const shown = Math.max(goal ?? 8, cups);
  const left = goal ? goal - cups : 0;
  return (
    <div className="water">
      <div className="waterhead">
        <div>
          <p>Water</p>
          <small>
            {goal
              ? left > 0
                ? `${cups} of ${goal} cups · ${left} to go`
                : `${cups} of ${goal} cups · goal reached`
              : `${cups} ${cups === 1 ? 'cup' : 'cups'} · 8 oz each`}
          </small>
        </div>
        <div className="waterbtns">
          <button aria-label="Remove a cup of water" disabled={!cups} onClick={() => setWater(day, cups - 1)}>
            <IconMinus />
          </button>
          <button aria-label="Add a cup of water" className="add" onClick={() => setWater(day, cups + 1)}>
            <IconPlus />
          </button>
        </div>
      </div>
      <div className="cups" role="group" aria-label="Cups of water">
        {Array.from({ length: Math.min(shown, 16) }, (_, i) => (
          <button
            key={i}
            className={'cup' + (i < cups ? ' full' : '')}
            aria-label={`Set water to ${i + 1} ${i ? 'cups' : 'cup'}`}
            onClick={() => setWater(day, i + 1 === cups ? i : i + 1)}
          >
            <svg viewBox="0 0 24 28" aria-hidden="true">
              <path className="glass" d="M4 3h16l-2 21.5a2 2 0 0 1-2 1.5H8a2 2 0 0 1-2-1.5Z" />
              <path className="fill" d="M5.1 10h13.8l-1.4 14.4a1.4 1.4 0 0 1-1.4 1.1H7.9a1.4 1.4 0 0 1-1.4-1.1Z" />
            </svg>
          </button>
        ))}
        {cups > 16 && <span className="cupmore">+{cups - 16}</span>}
      </div>
    </div>
  );
}
