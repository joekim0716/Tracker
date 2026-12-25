import { useEffect, useState } from 'react';
import { Seg } from './Controls';
import { loadBoard, useCloud, type BoardRow } from '../lib/cloud/cloud';
import { useStore } from '../lib/store';
import { fmt } from '../lib/num';

type Board = 'days' | 'prGain';

/** This week's leaderboard with your friends. Resets every Monday. */
export function Challenge() {
  const cloud = useCloud();
  const days = useStore((s) => s.days);
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [board, setBoard] = useState<Board>('days');
  const friendCount = cloud.links.filter((l) => l.status === 'accepted').length;

  useEffect(() => {
    let live = true;
    loadBoard()
      .then((r) => live && setRows(r))
      .catch(() => live && setRows((x) => x ?? []));
    return () => {
      live = false;
    };
  }, [days, friendCount]);

  if (!friendCount) return null;
  const val = (r: BoardRow) => (board === 'days' ? r.days : r.prGain);
  const sorted = [...(rows ?? [])].sort((a, b) => (val(b) ?? -1) - (val(a) ?? -1) || Number(b.mine) - Number(a.mine));
  let place = 0;
  let prev: number | null | undefined;

  return (
    <section className="section">
      <div className="sechead">
        <h2>This week</h2>
        <span>Resets Monday</span>
      </div>
      <Seg<Board>
        label="Challenge"
        value={board}
        onChange={setBoard}
        options={[
          { v: 'days', label: 'Days trained' },
          { v: 'prGain', label: 'PR jump' }
        ]}
      />
      <div className="list" style={{ marginTop: 10 }}>
        {rows === null ? (
          <p className="empty">Loading…</p>
        ) : (
          sorted.map((r, i) => {
            const v = val(r);
            if (v !== prev) place = i + 1;
            prev = v;
            return (
              <div className={'row boardrow' + (r.mine ? ' me' : '')} key={r.uid}>
                <span className={'place' + (v && place <= 3 ? ' p' + place : '')}>{v == null ? '–' : place}</span>
                <div className="rowmain">
                  <p>{r.mine ? 'You' : '@' + r.name}</p>
                  {v == null && <small>Hasn’t updated Tracker yet</small>}
                </div>
                <div className="rowend">
                  {v == null ? '–' : fmt(v)}
                  <small>{board === 'days' ? (v === 1 ? 'day' : 'days') : 'lb'}</small>
                </div>
              </div>
            );
          })
        )}
      </div>
      <p className="hint">
        {board === 'days'
          ? 'Days this week with at least one workout logged.'
          : 'How many pounds your estimated maxes went up this week, added across exercises.'}
      </p>
    </section>
  );
}
