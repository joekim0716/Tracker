import { useState } from 'react';
import { IconCheck, IconPlus } from './Icons';
import { toast } from './Toast';
import { deleteMeal, saveMeal, useDay, useStore } from '../lib/store';
import { fmt, itemTotals, r0, uid } from '../lib/num';
import { dayTitle, today } from '../lib/date';
import type { FoodItem } from '../lib/types';

/** Saved meals: one tap adds a usual breakfast or shake as one entry. */
export function Meals({ day, onAdd }: { day: string; onAdd: (items: FoodItem[], text: string) => void }) {
  const meals = useStore((s) => s.meals);
  const [making, setMaking] = useState(false);
  const [editing, setEditing] = useState(false);

  if (making) return <MakeMeal day={day} onDone={() => setMaking(false)} />;

  return (
    <>
      {meals.length > 0 ? (
        <>
          <div className="grouplabel">
            Your meals
            <button className="textbtn small" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Done' : 'Edit'}
            </button>
          </div>
          <div className="list">
            {meals.map((m) => {
              const t = itemTotals(m.items);
              return (
                <div className="row mealrow" key={m.id}>
                  <div className="rowmain">
                    <p>{m.name}</p>
                    <small>
                      {m.items.length > 1 ? `${m.items.length} foods · ` : ''}
                      {r0(t.p)} g protein · {r0(t.c)} g carbs · {r0(t.f)} g fat
                    </small>
                  </div>
                  <div className="rowend">
                    {fmt(t.cal)}
                    <small>cal</small>
                  </div>
                  {editing ? (
                    <button
                      className="mealbtn danger"
                      aria-label={`Delete ${m.name}`}
                      onClick={() => {
                        deleteMeal(m.id);
                        toast(`Deleted ${m.name}`);
                      }}
                    >
                      Delete
                    </button>
                  ) : (
                    <button className="mealbtn" aria-label={`Add ${m.name}`} onClick={() => onAdd(m.items, m.name)}>
                      <IconPlus />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className="hint" style={{ marginTop: 18 }}>
          Save a breakfast or shake you have often, and it adds in one tap. Log the foods in it first, then save them together here.
        </p>
      )}
      <button className="btn quiet wide" style={{ marginTop: 14 }} onClick={() => setMaking(true)}>
        <IconPlus /> New meal from {day === today() ? 'today’s' : dayTitle(day) + '’s'} food
      </button>
    </>
  );
}

function MakeMeal({ day, onDone }: { day: string; onDone: () => void }) {
  const d = useDay(day);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const items = d.foods.filter((e) => picked.includes(e.id)).flatMap((e) => e.items);
  const t = itemTotals(items);
  const ok = name.trim() && items.length;

  if (!d.foods.length)
    return (
      <>
        <p className="notice" style={{ marginTop: 16 }}>
          Nothing is logged for {day === today() ? 'today' : dayTitle(day)} yet. Add the foods in your meal first, then come back here to save them together.
        </p>
        <button className="btn quiet wide" style={{ marginTop: 12 }} onClick={onDone}>
          Back to meals
        </button>
      </>
    );

  return (
    <>
      <div className="grouplabel">Pick what’s in it</div>
      <div className="list">
        {d.foods.map((e) => {
          const on = picked.includes(e.id);
          const x = itemTotals(e.items);
          return (
            <button
              key={e.id}
              className="rowbtn"
              role="checkbox"
              aria-checked={on}
              onClick={() => setPicked((p) => (on ? p.filter((i) => i !== e.id) : [...p, e.id]))}
            >
              <span className={'tick' + (on ? ' on' : '')}>{on && <IconCheck />}</span>
              <div className="rowmain">
                <p>{e.text}</p>
                <small>{e.time}</small>
              </div>
              <div className="rowend">
                {fmt(x.cal)}
                <small>cal</small>
              </div>
            </button>
          );
        })}
      </div>
      <label className="field" style={{ marginTop: 14 }}>
        <span>Meal name</span>
        <input className="input" value={name} placeholder="Morning shake" maxLength={60} onChange={(e) => setName(e.target.value)} />
      </label>
      {items.length > 0 && (
        <p className="hint">
          {fmt(t.cal)} cal, {r0(t.p)} g protein, {r0(t.c)} g carbs, {r0(t.f)} g fat.
        </p>
      )}
      <div className="grid2" style={{ marginTop: 12 }}>
        <button className="btn quiet" onClick={onDone}>
          Cancel
        </button>
        <button
          className="btn primary"
          disabled={!ok}
          onClick={() => {
            const r = saveMeal({ id: uid(), name: name.trim(), items });
            toast(r === 'ok' ? `Saved ${name.trim()}` : 'That didn\u2019t save. Try again.');
            if (r === 'ok') onDone();
          }}
        >
          Save meal
        </button>
      </div>
    </>
  );
}
