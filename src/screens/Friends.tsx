import { useEffect, useState } from 'react';
import { Field, Seg } from '../components/Controls';
import { Sheet } from '../components/Sheet';
import { toast } from '../components/Toast';
import { IconRight } from '../components/Icons';
import { Feed } from '../components/Feed';
import { Challenge } from '../components/Challenge';
import { updateSettings, useStore } from '../lib/store';
import { fmt, r0 } from '../lib/num';
import { shortDay } from '../lib/date';
import {
  acceptRequest,
  claimUsername,
  deleteAccount,
  explain,
  getProfile,
  refreshLinks,
  removeLink,
  resetPassword,
  sendRequest,
  signIn,
  signOut,
  signUp,
  startCloud,
  useCloud,
  type FriendProfile,
  type Link
} from '../lib/cloud/cloud';

export function Friends() {
  const cloud = useCloud();
  useEffect(() => {
    startCloud();
  }, []);

  return (
    <>
      <header className="band">
        <div className="bandtop">
          <h1>Friends</h1>
        </div>
        {cloud.username && <p className="bandsub">@{cloud.username}</p>}
      </header>
      {!cloud.configured ? (
        <section className="section">
          <p className="notice">Accounts aren’t set up yet. Once they are, you can add friends here and see each other’s PRs.</p>
        </section>
      ) : !cloud.ready || (cloud.creating && cloud.uid && !cloud.username) ? (
        <section className="section">
          <p className="notice">
            <span className="spinner" style={{ display: 'inline-block', verticalAlign: -2, marginRight: 8 }} />
            Loading your account…
          </p>
        </section>
      ) : !cloud.uid ? (
        <SignIn />
      ) : !cloud.username ? (
        <PickName uid={cloud.uid} />
      ) : (
        <SignedIn />
      )}
    </>
  );
}

function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const go = async () => {
    setBusy(true);
    setMsg('');
    try {
      if (mode === 'up') await signUp(email, pw, name);
      else await signIn(email, pw);
    } catch (e) {
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  };
  const reset = async () => {
    if (!email.trim()) return setMsg('Type your email first, then tap Forgot password.');
    try {
      await resetPassword(email);
      setMsg(`If ${email.trim()} has an account, a reset link is on its way.`);
    } catch (e) {
      setMsg(explain(e));
    }
  };

  return (
    <section className="section">
      <div className="card stack" style={{ padding: 16 }}>
        <Seg
          label="Account"
          value={mode}
          onChange={(m) => (setMode(m), setMsg(''))}
          options={[
            { v: 'in', label: 'Sign in' },
            { v: 'up', label: 'Create account' }
          ]}
        />
        <Field label="Email">
          <input
            className="input"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password">
          <input
            className="input"
            type="password"
            autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && mode === 'in' && go()}
          />
        </Field>
        {mode === 'up' && (
          <Field label="Username">
            <input
              className="input"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              placeholder="letters, numbers or _"
              value={name}
              onChange={(e) =>
                setName(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9_]/g, '')
                    .slice(0, 20)
                )
              }
            />
          </Field>
        )}
        {msg && <p className="formmsg">{msg}</p>}
        <button className="btn primary wide" disabled={busy || !email || pw.length < 6 || (mode === 'up' && name.length < 3)} onClick={go}>
          {busy ? 'One moment…' : mode === 'up' ? 'Create account' : 'Sign in'}
        </button>
        {mode === 'in' && (
          <button className="textbtn" style={{ alignSelf: 'center' }} onClick={reset}>
            Forgot password
          </button>
        )}
      </div>
      <p className="hint">
        An account lets friends see your PRs. Your food and body weight never leave this phone, and everything still works without an account.
      </p>
    </section>
  );
}

function PickName({ uid }: { uid: string }) {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <section className="section">
      <div className="card stack" style={{ padding: 16 }}>
        <h3 className="cardtitle">Pick a username</h3>
        <p className="hint" style={{ margin: 0 }}>
          Friends add you with it.
        </p>
        <input
          className="input"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="letters, numbers or _"
          value={name}
          onChange={(e) =>
            setName(
              e.target.value
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, '')
                .slice(0, 20)
            )
          }
        />
        {msg && <p className="formmsg">{msg}</p>}
        <button
          className="btn primary wide"
          disabled={busy || name.length < 3}
          onClick={async () => {
            setBusy(true);
            setMsg('');
            try {
              await claimUsername(uid, name);
            } catch (e) {
              setMsg(explain(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          Save username
        </button>
        <button className="textbtn" style={{ alignSelf: 'center' }} onClick={() => signOut()}>
          Sign out
        </button>
      </div>
    </section>
  );
}

function SignedIn() {
  const cloud = useCloud();
  useEffect(() => {
    refreshLinks();
    const t = setInterval(() => document.visibilityState === 'visible' && refreshLinks(), 30_000);
    return () => clearInterval(t);
  }, []);
  const share = useStore((s) => s.settings.share);
  const [add, setAdd] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Link | null>(null);
  const [account, setAccount] = useState(false);
  const me = cloud.uid!;
  const friends = cloud.links.filter((l) => l.status === 'accepted');
  const incoming = cloud.links.filter((l) => l.status === 'pending' && l.to === me);
  const outgoing = cloud.links.filter((l) => l.status === 'pending' && l.from === me);
  const other = (l: Link) => (l.from === me ? { uid: l.to, name: l.toName } : { uid: l.from, name: l.fromName });

  const doAdd = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await sendRequest(add);
      toast(r === 'accepted' ? `You and @${add} are now friends` : `Request sent to @${add}`);
      setAdd('');
    } catch (e) {
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="section">
        <div className="sechead">
          <h2>Add a friend</h2>
        </div>
        <div className="addrow">
          <div className="search" style={{ flex: 1 }}>
            <span className="at">@</span>
            <input
              className="input"
              style={{ paddingLeft: 30 }}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="username"
              value={add}
              enterKeyHint="send"
              onChange={(e) =>
                setAdd(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9_@]/g, '')
                    .slice(0, 21)
                )
              }
              onKeyDown={(e) => e.key === 'Enter' && add.length >= 3 && doAdd()}
            />
          </div>
          <button className="btn primary" disabled={busy || add.replace('@', '').length < 3} onClick={doAdd}>
            Add
          </button>
        </div>
        {msg && <p className="formmsg">{msg}</p>}
      </section>

      {incoming.length > 0 && (
        <section className="section">
          <div className="sechead">
            <h2>Requests</h2>
          </div>
          <div className="list">
            {incoming.map((l) => (
              <div className="row" key={l.id}>
                <span className="avatar">{l.fromName[0]?.toUpperCase()}</span>
                <div className="rowmain">
                  <p>@{l.fromName}</p>
                  <small>Wants to be friends</small>
                </div>
                <button
                  className="addpill"
                  onClick={() =>
                    acceptRequest(l.id)
                      .then(() => toast(`You and @${l.fromName} are now friends`))
                      .catch((e) => toast(explain(e)))
                  }
                >
                  Accept
                </button>
                <button className="addpill quiet" onClick={() => removeLink(l.id).catch((e) => toast(explain(e)))}>
                  Decline
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {cloud.oldRules && (
        <section className="section">
          <p className="notice">The newest friend features need the updated Firebase rules. Until they’re published, your PRs still share as before.</p>
        </section>
      )}

      <Challenge />

      <Feed />

      <section className="section">
        <div className="sechead">
          <h2>Friends</h2>
          {friends.length > 0 && <span>{friends.length}</span>}
        </div>
        {friends.length ? (
          <div className="list">
            {friends.map((l) => (
              <FriendRow key={l.id} uid={other(l).uid} name={other(l).name} onOpen={() => setOpen(l)} />
            ))}
          </div>
        ) : (
          <p className="empty">Add a friend by their username, and once they accept, their PRs show here.</p>
        )}
        {outgoing.length > 0 && (
          <div className="list" style={{ marginTop: 10 }}>
            {outgoing.map((l) => (
              <div className="row" key={l.id}>
                <span className="avatar quiet">{l.toName[0]?.toUpperCase()}</span>
                <div className="rowmain">
                  <p>@{l.toName}</p>
                  <small>Waiting for them to accept</small>
                </div>
                <button className="addpill quiet" onClick={() => removeLink(l.id).catch((e) => toast(explain(e)))}>
                  Cancel
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="sechead">
          <h2>What friends see</h2>
        </div>
        <div className="list">
          <div className="row">
            <div className="rowmain">
              <p>Your PRs</p>
              <small>Your best set for each exercise</small>
            </div>
            <span className="always">Always</span>
          </div>
          <Toggle label="Your goals" sub="Calories, protein, carbs and fat" on={share.goals} set={(v) => updateSettings({ share: { ...share, goals: v } })} />
          <Toggle
            label="Your gym streak"
            sub="How many weeks in a row you’ve worked out"
            on={share.streak}
            set={(v) => updateSettings({ share: { ...share, streak: v } })}
          />
          <Toggle
            label="Your weekly challenge numbers"
            sub="Days trained and PR jump this week"
            on={share.week}
            set={(v) => updateSettings({ share: { ...share, week: v } })}
          />
          <Toggle
            label="Your recent workouts"
            sub="Everything from the last 7 days"
            on={share.lifts}
            set={(v) => updateSettings({ share: { ...share, lifts: v } })}
          />
        </div>
        <p className="hint">
          Your food log and body weight are never shared.{cloud.syncing === 'offline' ? ' You’re offline, so changes go up when you reconnect.' : ''}
        </p>
      </section>

      <section className="section">
        <div className="list">
          <button className="rowbtn" onClick={() => setAccount(true)}>
            <div className="rowmain">
              <p>Account</p>
              <small>{cloud.email}</small>
            </div>
            <IconRight className="chev" />
          </button>
        </div>
      </section>

      {open && <FriendSheet uid={other(open).uid} name={other(open).name} link={open} onClose={() => setOpen(null)} />}
      {account && <AccountSheet onClose={() => setAccount(false)} />}
    </>
  );
}

function Toggle({ label, sub, on, set }: { label: string; sub: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="row toggle">
      <div className="rowmain">
        <p>{label}</p>
        <small>{sub}</small>
      </div>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} aria-label={label} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}

const cache = new Map<string, FriendProfile | null>();

function FriendRow({ uid, name, onOpen }: { uid: string; name: string; onOpen: () => void }) {
  const [p, setP] = useState<FriendProfile | null | undefined>(cache.get(uid));
  useEffect(() => {
    getProfile(uid)
      .then((x) => (cache.set(uid, x), setP(x)))
      .catch(() => setP((v) => v ?? null));
  }, [uid]);
  const top = p?.prs?.[0];
  return (
    <button className="rowbtn" onClick={onOpen}>
      <span className="avatar">{name[0]?.toUpperCase()}</span>
      <div className="rowmain">
        <p>@{name}</p>
        <small>
          {p === undefined
            ? 'Loading…'
            : [p?.streak ? `${p.streak}-week streak` : '', top ? `Latest PR: ${top.name}, ${prText(top)}` : 'No PRs yet'].filter(Boolean).join(' · ')}
        </small>
      </div>
      <IconRight className="chev" />
    </button>
  );
}

const prText = (pr: FriendProfile['prs'][number]) => (pr.weight ? `${fmt(pr.weight)} lb × ${fmt(pr.reps)}` : `${fmt(pr.reps)} reps`);

function FriendSheet({ uid, name, link, onClose }: { uid: string; name: string; link: Link; onClose: () => void }) {
  const [p, setP] = useState<FriendProfile | null | undefined>(cache.get(uid));
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    getProfile(uid)
      .then((x) => (cache.set(uid, x), setP(x)))
      .catch(() => setP((v) => v ?? null));
  }, [uid]);
  return (
    <Sheet title={`@${name}`} onClose={onClose} tall>
      <div className="stack">
        {p === undefined ? (
          <p className="notice">Loading…</p>
        ) : !p ? (
          <p className="notice">@{name} hasn’t shared anything yet.</p>
        ) : (
          <>
            {p.updatedAt && (
              <p className="hint" style={{ margin: 0 }}>
                Updated {p.updatedAt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
              </p>
            )}
            {p.streak ? (
              <div className="streakcard">
                <b>{p.streak}</b>
                <span>{p.streak === 1 ? 'week' : 'weeks in a row'} with a workout</span>
              </div>
            ) : null}
            <div>
              <div className="grouplabel" style={{ marginTop: 0 }}>
                Latest PRs
              </div>
              {p.prs.length ? (
                <div className="list">
                  {p.prs.slice(0, 12).map((pr) => (
                    <div className="row" key={pr.name + pr.date}>
                      <div className="rowmain">
                        <p>{pr.name}</p>
                        <small>
                          {prText(pr)} · {shortDay(pr.date)}
                        </small>
                      </div>
                      {pr.weight > 0 && (
                        <div className="rowend">
                          {fmt(pr.max)}
                          <small>est. max</small>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="notice">No PRs yet.</p>
              )}
            </div>
            {p.goals && (
              <div>
                <div className="grouplabel">Goals</div>
                <div className="statrow">
                  <div>
                    <b className="num">{p.goals.cal ? fmt(p.goals.cal) : '–'}</b>cal
                  </div>
                  <div>
                    <b className="num">{p.goals.p ? r0(p.goals.p) + ' g' : '–'}</b>protein
                  </div>
                  <div>
                    <b className="num">{p.goals.c ? r0(p.goals.c) + ' g' : '–'}</b>carbs
                  </div>
                </div>
              </div>
            )}
            {p.lifts && (
              <div>
                <div className="grouplabel">Last 7 days</div>
                {p.lifts.length ? (
                  <div className="list">
                    {p.lifts.map((w, i) => (
                      <div className="row" key={i}>
                        <div className="rowmain">
                          <p>{w.name}</p>
                          <small>
                            {shortDay(w.date)}
                            {w.summary ? ` · ${w.summary}` : ''}
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="notice">No workouts in the last 7 days.</p>
                )}
              </div>
            )}
          </>
        )}
        <button
          className="btn quiet"
          style={{ color: armed ? '#fff' : 'var(--danger)', background: armed ? 'var(--danger)' : undefined }}
          onClick={() => {
            if (!armed) return setArmed(true);
            removeLink(link.id)
              .then(() => toast(`Removed @${name}`))
              .catch((e) => toast(explain(e)));
            onClose();
          }}
        >
          {armed ? 'Tap to remove friend' : 'Remove friend'}
        </button>
      </div>
    </Sheet>
  );
}

function AccountSheet({ onClose }: { onClose: () => void }) {
  const cloud = useCloud();
  const [del, setDel] = useState(false);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Account" onClose={onClose}>
      <div className="stack">
        <div className="list">
          <div className="row">
            <div className="rowmain">
              <p>@{cloud.username}</p>
              <small>{cloud.email}</small>
            </div>
          </div>
        </div>
        <button
          className="btn quiet wide"
          onClick={() => {
            signOut();
            onClose();
          }}
        >
          Sign out
        </button>
        {!del ? (
          <button className="btn danger wide" onClick={() => setDel(true)}>
            Delete account
          </button>
        ) : (
          <div className="card stack" style={{ padding: 14 }}>
            <p style={{ fontSize: 15 }}>
              This deletes your account, your username and what you shared, and removes you from your friends’ lists. Your entries on this phone stay.
            </p>
            <Field label="Enter your password to confirm">
              <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </Field>
            {msg && <p className="formmsg">{msg}</p>}
            <button
              className="btn wide"
              style={{ background: 'var(--danger)', color: '#fff' }}
              disabled={busy || pw.length < 6}
              onClick={async () => {
                setBusy(true);
                setMsg('');
                try {
                  await deleteAccount(pw);
                  toast('Account deleted');
                  onClose();
                } catch (e) {
                  setMsg(explain(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete my account
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
