import { useCallback, useEffect, useState } from 'react';
import { toast } from './Toast';
import { EMOJI, explain, loadFeed, react, useCloud, type Emoji, type FeedItem } from '../lib/cloud/cloud';
import { fmt } from '../lib/num';
import { dayTitle } from '../lib/date';

const ORDER: Emoji[] = ['fire', 'strong', 'clap'];
const LABEL: Record<Emoji, string> = { fire: 'Fire', strong: 'Strong', clap: 'Clap' };

/** Recent PRs from you and your friends, with reactions. */
export function Feed() {
  const cloud = useCloud();
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const linkKey = cloud.links
    .filter((l) => l.status === 'accepted')
    .map((l) => l.id)
    .join();

  const refresh = useCallback(() => {
    loadFeed()
      .then(setItems)
      .catch(() => setItems((x) => x ?? []));
  }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(() => document.visibilityState === 'visible' && refresh(), 45_000);
    return () => clearInterval(t);
  }, [refresh, linkKey]);

  const tap = async (it: FeedItem, e: Emoji) => {
    const mineNow = it.reactions.find((r) => r.reactor === cloud.uid)?.emoji;
    const next = mineNow === e ? null : e;
    // Show it right away, then save.
    setItems(
      (list) =>
        list?.map((x) =>
          x === it
            ? {
                ...x,
                reactions: [
                  ...x.reactions.filter((r) => r.reactor !== cloud.uid),
                  ...(next ? [{ reactor: cloud.uid!, reactorName: cloud.username ?? '', emoji: next }] : [])
                ]
              }
            : x
        ) ?? null
    );
    try {
      await react(it.owner, it.key, next);
    } catch (err) {
      toast(cloud.oldRules ? 'Reactions start working once the new rules are published.' : explain(err));
      refresh();
    }
  };

  return (
    <section className="section">
      <div className="sechead">
        <h2>Feed</h2>
        <span>Last 30 days</span>
      </div>
      {items === null ? (
        <p className="empty">Loading…</p>
      ) : !items.length ? (
        <p className="empty">New PRs from you and your friends show up here.</p>
      ) : (
        <div className="list">
          {items.map((it) => {
            const counts = ORDER.map((e) => [e, it.reactions.filter((r) => r.emoji === e)] as const);
            const mine = it.reactions.find((r) => r.reactor === cloud.uid)?.emoji;
            return (
              <div className="feedrow" key={it.owner + it.key}>
                <span className={'avatar' + (it.mine ? ' me' : '')}>{it.ownerName[0]?.toUpperCase()}</span>
                <div className="feedmain">
                  <p>
                    <b>{it.mine ? 'You' : '@' + it.ownerName}</b> hit a PR on {it.pr.name}
                  </p>
                  <small>
                    {it.pr.weight ? `${fmt(it.pr.weight)} lb × ${fmt(it.pr.reps)}, est. max ${fmt(it.pr.max)} lb` : `${fmt(it.pr.reps)} reps`} ·{' '}
                    {dayTitle(it.pr.date)}
                  </small>
                  <div className="reacts">
                    {it.mine
                      ? counts
                          .filter(([, rs]) => rs.length)
                          .map(([e, rs]) => (
                            <button
                              key={e}
                              className="react"
                              aria-label={`${LABEL[e]} from ${rs.map((r) => '@' + r.reactorName).join(', ')}`}
                              onClick={() => toast(`${EMOJI[e]} from ${rs.map((r) => '@' + r.reactorName).join(', ')}`)}
                            >
                              {EMOJI[e]} <span>{rs.length}</span>
                            </button>
                          ))
                      : counts.map(([e, rs]) => (
                          <button
                            key={e}
                            className="react"
                            aria-pressed={mine === e}
                            aria-label={`${LABEL[e]}${rs.length ? `, ${rs.length}` : ''}`}
                            onClick={() => tap(it, e)}
                          >
                            {EMOJI[e]} {rs.length > 0 && <span>{rs.length}</span>}
                          </button>
                        ))}
                    {it.mine && !it.reactions.length && <small className="noreacts">No reactions yet</small>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
