import { Sheet } from './Sheet';
import { toast } from './Toast';
import { addFood, useDay, useStore } from '../lib/store';
import { dayTotals, fmt, r0, r1, uid } from '../lib/num';
import { timeNow, today, dayTitle } from '../lib/date';
import { leftOf, suggest, type Focus, type Idea } from '../lib/suggest';
import type { FoodItem } from '../lib/types';

const FOCUS: Record<Focus, string> = {
  protein: 'Foods high in protein fit best.',
  carbs: 'Foods with more carbs fit best.',
  fat: 'Foods with some fat fit best.',
  balanced: 'These fit what’s left.',
  light: 'You’re at your calorie goal, so these are the lightest options.'
};

/** Suggests foods that fit what's left of today's goals, each one tap to add. */
export function WhatToEat({ day, onClose }: { day: string; onClose: () => void }) {
  const d = useDay(day);
  const goals = useStore((s) => s.settings.goals);
  const recent = useStore((s) => s.recent);
  const t = dayTotals(d);
  const l = leftOf(goals, t);
  const { focus, ideas } = suggest(l, recent);

  const parts: string[] = [];
  if (l.cal != null) parts.push(l.cal >= 0 ? `${fmt(l.cal)} cal` : `${fmt(-l.cal)} cal over`);
  if (l.p != null && l.p > 0) parts.push(`${r0(l.p)} g protein`);
  if (l.c != null && l.c > 0) parts.push(`${r0(l.c)} g carbs`);
  if (l.f != null && l.f > 0) parts.push(`${r0(l.f)} g fat`);
  const allMet = (l.cal == null || l.cal <= 0) && (l.p == null || l.p <= 0) && (l.c == null || l.c <= 0) && (l.f == null || l.f <= 0);

  const add = (i: Idea) => {
    const items: FoodItem[] = i.recent ? i.recent.items : [{ name: i.name, amount: i.portion, cal: i.n.cal, p: r1(i.n.p), c: r1(i.n.c), f: r1(i.n.f) }];
    const r = addFood(day, { id: uid(), text: i.name, time: timeNow(), ts: Date.now(), items, source: i.recent ? 'recent' : 'common' });
    toast(r === 'ok' ? `Added ${i.name}, ${fmt(i.n.cal)} cal` : 'That didn\u2019t save. Try again.');
  };

  return (
    <Sheet title="What should I eat?" onClose={onClose} tall>
      <div className="stack">
        <div className="lefthead">
          <p>{day === today() ? 'Left today' : `Left on ${dayTitle(day)}`}</p>
          <h3>{parts.length ? parts.join(' · ') : 'Nothing left to fill'}</h3>
          {!allMet && <span>{FOCUS[focus]}</span>}
        </div>
        {allMet ? (
          <p className="notice">You’ve reached every goal you set for today.</p>
        ) : ideas.length ? (
          <div className="list">
            {ideas.map((i) => (
              <div className="row" key={i.key}>
                <div className="rowmain">
                  <p>{i.name}</p>
                  <small>
                    {i.portion} · {fmt(i.n.cal)} cal · {r0(i.n.p)}p {r0(i.n.c)}c {r0(i.n.f)}f
                  </small>
                </div>
                <button className="addpill" aria-label={`Add ${i.name}`} onClick={() => add(i)}>
                  Add
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="notice">Nothing in the built-in list fits what’s left. Enter numbers on Add food works for anything else.</p>
        )}
        <p className="hint">Picked from common foods and foods you’ve added before. Adding one updates what’s left, so you can keep going.</p>
      </div>
    </Sheet>
  );
}
