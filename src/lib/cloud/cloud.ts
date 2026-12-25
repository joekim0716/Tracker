import { useSyncExternalStore } from 'react';
import { cloudConfig, USE_EMULATOR } from './config';
import { buildShared, type SharedPR, type SharedProfile } from './share';
import { prKey } from '../streaks';
import { allDays, allMeals, allSettings, allTemplates, mergeDays, mergeSaved, subscribe as subscribeStore, updateSettings } from '../store';
import { cleanSettings } from '../storage';

/**
 * Accounts and friends, on Firebase. The Firebase code loads only when it's
 * needed, so the rest of the app stays fast and works offline without it.
 *
 * Firestore layout (see firebase/firestore.rules):
 *   usernames/{name}  -> { uid }                 unique usernames
 *   profiles/{uid}    -> what you share          readable by you and accepted friends
 *   links/{a_b}       -> a friend request or friendship between two people
 *   reactions/{owner_prKey_reactor} -> one friend's reaction to one PR
 */

export type Link = {
  id: string;
  from: string;
  to: string;
  fromName: string;
  toName: string;
  status: 'pending' | 'accepted';
};
export type CloudState = {
  ready: boolean; // finished checking whether someone is signed in
  configured: boolean;
  uid: string | null;
  email: string | null;
  username: string | null;
  links: Link[];
  syncing: 'idle' | 'saving' | 'saved' | 'offline' | 'error';
  creating: boolean; // between making the account and saving its username
  oldRules: boolean; // the database's rules predate a newer feature
  backup: 'off' | 'idle' | 'saving' | 'saved' | 'offline' | 'error' | 'rules';
  backupAt: number | null;
};

let state: CloudState = {
  ready: false,
  configured: !!cloudConfig(),
  uid: null,
  email: null,
  username: null,
  links: [],
  syncing: 'idle',
  creating: false,
  oldRules: false,
  backup: 'off',
  backupAt: null
};
const subs = new Set<() => void>();
const set = (p: Partial<CloudState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
export const useCloud = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state
  );

type FB = {
  app: typeof import('firebase/app');
  auth: typeof import('firebase/auth');
  fs: typeof import('firebase/firestore/lite');
  a: import('firebase/auth').Auth;
  db: import('firebase/firestore/lite').Firestore;
};
let fbPromise: Promise<FB> | null = null;

const load = () => {
  if (fbPromise) return fbPromise;
  const cfg = cloudConfig();
  if (!cfg) return Promise.reject(new Error('Accounts aren\u2019t set up yet.'));
  fbPromise = (async () => {
    const [app, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')]);
    const fapp = app.initializeApp(cfg);
    const a = auth.initializeAuth(fapp, { persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence] });
    const db = fs.getFirestore(fapp);
    if (USE_EMULATOR) {
      auth.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
      fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
    return { app, auth, fs, a, db };
  })();
  return fbPromise;
};

export const pairId = (a: string, b: string) => (a < b ? `${a}_${b}` : `${b}_${a}`);
export const cleanName = (s: string) => s.trim().toLowerCase().replace(/^@/, '');
export const validName = (s: string) => /^[a-z0-9_]{3,20}$/.test(s);

/** Plain-language messages for Firebase's error codes. */
export const explain = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-email': 'That email address doesn\u2019t look right.',
    'auth/email-already-in-use': 'That email already has an account. Try signing in.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/invalid-credential': 'That email or password isn\u2019t right.',
    'auth/wrong-password': 'That password isn\u2019t right.',
    'auth/user-not-found': 'No account uses that email.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
    'auth/network-request-failed': 'You\u2019re offline. Connect to the internet and try again.',
    'auth/requires-recent-login': 'For safety, enter your password again first.',
    'permission-denied': 'That isn\u2019t allowed.',
    unavailable: 'You\u2019re offline. Connect to the internet and try again.'
  };
  return map[code] ?? (e instanceof Error && e.message && !code ? e.message : 'Something went wrong. Try again.');
};

let unsubLinks: (() => void)[] = [];
let started = false;

/** Starts watching sign-in. Called once when the Friends tab first opens, or at
 *  launch if this phone was signed in before. */
export const startCloud = async () => {
  if (started || !cloudConfig()) {
    if (!cloudConfig()) set({ ready: true });
    return;
  }
  started = true;
  try {
    const { auth, a } = await load();
    auth.onAuthStateChanged(a, async (u) => {
      unsubLinks.forEach((f) => f());
      unsubLinks = [];
      if (!u) {
        localStorage.removeItem('t1:signedin');
        set({ ready: true, uid: null, email: null, username: null, links: [], backup: 'off', backupAt: null });
        return;
      }
      localStorage.setItem('t1:signedin', '1');
      set({ uid: u.uid, email: u.email });
      await loadUsername(u.uid);
      set({ ready: true });
      watchLinks(u.uid);
      schedulePublish(0);
      firstBackup(u.uid);
    });
  } catch (e) {
    set({ ready: true, syncing: 'error' });
    console.warn(e);
  }
};
export const wasSignedIn = () => localStorage.getItem('t1:signedin') === '1';

const loadUsername = async (uid: string) => {
  const { fs, db } = await load();
  try {
    const snap = await fs.getDoc(fs.doc(db, 'profiles', uid));
    const name = snap.exists() ? (snap.data().username as string) : null;
    if (name) return set({ username: name });
    if (state.username) return; // just claimed while this was loading
    // A username may be claimed without a profile yet (if the app closed in between).
    const q = await fs.getDocs(fs.query(fs.collection(db, 'usernames'), fs.where('uid', '==', uid), fs.limit(1)));
    set({ username: q.empty ? state.username : q.docs[0].id });
  } catch {
    /* keep whatever we know */
  }
};

/** Friend requests and friendships. The light Firestore library has no live
 *  updates, so this refreshes when the app comes back to the screen, every 30
 *  seconds while the Friends tab is open, and after each change you make. */
export const refreshLinks = async () => {
  const uid = state.uid;
  if (!uid) return;
  const { fs, db } = await load();
  try {
    const [a, b] = await Promise.all((['from', 'to'] as const).map((side) => fs.getDocs(fs.query(fs.collection(db, 'links'), fs.where(side, '==', uid)))));
    const links = [...a.docs, ...b.docs].map((d) => ({ id: d.id, ...(d.data() as Omit<Link, 'id'>) }));
    if (state.uid === uid) set({ links });
  } catch {
    /* offline: keep what we have */
  }
};
const watchLinks = (uid: string) => {
  refreshLinks();
  const onShow = () => document.visibilityState === 'visible' && state.uid === uid && refreshLinks();
  document.addEventListener('visibilitychange', onShow);
  unsubLinks.push(() => document.removeEventListener('visibilitychange', onShow));
};

export const signUp = async (email: string, password: string, username: string) => {
  const name = cleanName(username);
  if (!validName(name)) throw new Error('Usernames use 3 to 20 letters, numbers or _.');
  const { auth, a } = await load();
  set({ creating: true });
  try {
    const cred = await auth.createUserWithEmailAndPassword(a, email.trim(), password);
    await claimUsername(cred.user.uid, name);
  } finally {
    set({ creating: false });
  }
};

export const claimUsername = async (uid: string, username: string) => {
  const name = cleanName(username);
  if (!validName(name)) throw new Error('Usernames use 3 to 20 letters, numbers or _.');
  const { fs, db } = await load();
  const ref = fs.doc(db, 'usernames', name);
  try {
    await fs.runTransaction(db, async (tx) => {
      const cur = await tx.get(ref);
      if (cur.exists() && cur.data().uid !== uid) throw Object.assign(new Error('taken'), { code: 'taken' });
      if (!cur.exists()) tx.set(ref, { uid });
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'taken' || (e as { code?: string }).code === 'permission-denied')
      throw new Error(`@${name} is taken. Try another username.`);
    throw e;
  }
  set({ username: name });
  await publishNow();
};

export const signIn = async (email: string, password: string) => {
  const { auth, a } = await load();
  await auth.signInWithEmailAndPassword(a, email.trim(), password);
};
export const resetPassword = async (email: string) => {
  const { auth, a } = await load();
  await auth.sendPasswordResetEmail(a, email.trim());
};
export const signOut = async () => {
  const { auth, a } = await load();
  await auth.signOut(a);
};

/** Deletes the account and everything it shared. Entries on this phone stay. */
export const deleteAccount = async (password: string) => {
  const { auth, fs, a, db } = await load();
  const u = a.currentUser;
  if (!u || !u.email) return;
  await auth.reauthenticateWithCredential(u, auth.EmailAuthProvider.credential(u.email, password));
  await deleteBackup().catch(() => {});
  for (const l of state.links) await fs.deleteDoc(fs.doc(db, 'links', l.id)).catch(() => {});
  await fs.deleteDoc(fs.doc(db, 'profiles', u.uid)).catch(() => {});
  if (state.username) await fs.deleteDoc(fs.doc(db, 'usernames', state.username)).catch(() => {});
  await auth.deleteUser(u);
};

export const sendRequest = async (username: string) => {
  const name = cleanName(username);
  const { fs, db } = await load();
  if (!state.uid || !state.username) throw new Error('Pick a username first.');
  if (!validName(name)) throw new Error('Usernames use 3 to 20 letters, numbers or _.');
  if (name === state.username) throw new Error('That\u2019s your own username.');
  const u = await fs.getDoc(fs.doc(db, 'usernames', name));
  if (!u.exists()) throw new Error(`No one uses @${name}.`);
  const to = u.data().uid as string;
  const id = pairId(state.uid, to);
  const existing = state.links.find((l) => l.id === id);
  if (existing?.status === 'accepted') throw new Error(`You and @${name} are already friends.`);
  if (existing && existing.to === state.uid) return acceptRequest(existing.id).then(() => 'accepted' as const);
  if (existing) throw new Error(`You already asked @${name}.`);
  await fs.setDoc(fs.doc(db, 'links', id), { from: state.uid, to, fromName: state.username, toName: name, status: 'pending', createdAt: fs.serverTimestamp() });
  await refreshLinks();
  return 'sent' as const;
};
export const acceptRequest = async (id: string) => {
  const { fs, db } = await load();
  await fs.updateDoc(fs.doc(db, 'links', id), { status: 'accepted' });
  await refreshLinks();
};
export const removeLink = async (id: string) => {
  const { fs, db } = await load();
  await fs.deleteDoc(fs.doc(db, 'links', id));
  await refreshLinks();
};

export type FriendProfile = SharedProfile & { updatedAt: Date | null };
export const getProfile = async (uid: string): Promise<FriendProfile | null> => {
  const { fs, db } = await load();
  const snap = await fs.getDoc(fs.doc(db, 'profiles', uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    username: String(d.username ?? ''),
    prs: Array.isArray(d.prs) ? d.prs : [],
    goals: d.goals ?? null,
    lifts: Array.isArray(d.lifts) ? d.lifts : null,
    streak: typeof d.streak === 'number' ? d.streak : null,
    week: d.week && typeof d.week.start === 'string' ? { start: d.week.start, days: Number(d.week.days) || 0, prGain: Number(d.week.prGain) || 0 } : null,
    updatedAt: d.updatedAt?.toDate?.() ?? null
  };
};

// ---- Keeping what you share up to date ----
let timer: ReturnType<typeof setTimeout> | null = null;
let lastSent = '';
const schedulePublish = (ms = 2500) => {
  if (!state.uid || !state.username) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => publishNow().catch(() => {}), ms);
};
export const publishNow = async () => {
  if (!state.uid || !state.username) return;
  const shared = buildShared(state.username, allDays(), allSettings());
  const body = JSON.stringify(shared);
  if (body === lastSent) return;
  if (!navigator.onLine) return set({ syncing: 'offline' });
  const { fs, db } = await load();
  set({ syncing: 'saving' });
  try {
    // Rules published before a newer field existed refuse it: drop the newest
    // fields one at a time and share the rest.
    const { week: _w, ...noWeek } = shared;
    const { streak: _s, ...neither } = noWeek;
    const tries = [shared, noWeek, neither];
    let lastErr: unknown = null;
    let ok = -1;
    for (let i = 0; i < tries.length; i++) {
      try {
        await fs.setDoc(fs.doc(db, 'profiles', state.uid), { ...tries[i], updatedAt: fs.serverTimestamp() });
        ok = i;
        break;
      } catch (e) {
        lastErr = e;
        if ((e as { code?: string })?.code !== 'permission-denied') break;
      }
    }
    if (ok < 0) throw lastErr;
    const trimmed = ok > 0 && ('week' in shared || 'streak' in shared);
    if (trimmed !== state.oldRules) set({ oldRules: trimmed });
    lastSent = body;
    set({ syncing: 'saved' });
  } catch (e) {
    set({ syncing: 'error' });
    throw e;
  }
};
subscribeStore(() => schedulePublish());
addEventListener('online', () => schedulePublish(500));

// ---- Feed of recent PRs, with reactions ----
export type Emoji = 'fire' | 'strong' | 'clap';
export const EMOJI: Record<Emoji, string> = { fire: '\u{1F525}', strong: '\u{1F4AA}', clap: '\u{1F44F}' };
export type Reaction = { reactor: string; reactorName: string; emoji: Emoji };
export type FeedItem = { owner: string; ownerName: string; mine: boolean; pr: SharedPR; key: string; reactions: Reaction[] };

/** Recent PRs (last 30 days) from you and your friends, newest first, with reactions. */
export const loadFeed = async (): Promise<FeedItem[]> => {
  if (!state.uid || !state.username) return [];
  const { fs, db } = await load();
  const me = state.uid;
  const friends = state.links.filter((l) => l.status === 'accepted').slice(0, 40);
  const owners = [
    { uid: me, name: state.username, prs: buildShared(state.username, allDays(), allSettings()).prs },
    ...(await Promise.all(
      friends.map(async (l) => {
        const uid = l.from === me ? l.to : l.from;
        const p = await getProfile(uid).catch(() => null);
        return { uid, name: p?.username || (l.from === me ? l.toName : l.fromName), prs: p?.prs ?? [] };
      })
    ))
  ];
  const since = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  })();
  const reactions = new Map<string, Reaction[]>();
  let refused = false;
  await Promise.all(
    owners.map(async (o) => {
      try {
        const snap = await fs.getDocs(fs.query(fs.collection(db, 'reactions'), fs.where('owner', '==', o.uid)));
        snap.forEach((doc) => {
          const r = doc.data();
          if (!(r.emoji in EMOJI)) return;
          const k = `${o.uid}_${r.prKey}`;
          reactions.set(k, [...(reactions.get(k) ?? []), { reactor: String(r.reactor), reactorName: String(r.reactorName ?? ''), emoji: r.emoji }]);
        });
      } catch (e) {
        if ((e as { code?: string })?.code === 'permission-denied') refused = true;
      }
    })
  );
  if (refused !== state.oldRules) set({ oldRules: refused });
  return owners
    .flatMap((o) =>
      o.prs
        .filter((pr) => typeof pr?.date === 'string' && pr.date >= since)
        .map((pr) => {
          const key = prKey(String(pr.name), Number(pr.max) || 0);
          return { owner: o.uid, ownerName: o.name, mine: o.uid === me, pr, key, reactions: reactions.get(`${o.uid}_${key}`) ?? [] };
        })
    )
    .sort((a, b) => b.pr.date.localeCompare(a.pr.date) || b.pr.max - a.pr.max)
    .slice(0, 40);
};

/** Sets your reaction on a friend's PR, or takes it off when emoji is null. */
export const react = async (owner: string, key: string, emoji: Emoji | null) => {
  if (!state.uid || !state.username || owner === state.uid) return;
  const { fs, db } = await load();
  const ref = fs.doc(db, 'reactions', `${owner}_${key}_${state.uid}`);
  if (!emoji) return fs.deleteDoc(ref);
  await fs.setDoc(ref, { owner, reactor: state.uid, reactorName: state.username, prKey: key, emoji, createdAt: fs.serverTimestamp() });
};

// ---- Cloud backup: a private copy of your entries, readable only by you ----
// backups/{uid} holds settings, meals and routines; backups/{uid}/days/{date}
// holds one day each. Both store the app's own JSON as text. A restore only adds:
// nothing on the phone is replaced or deleted by what's in the cloud.

/** What this phone last uploaded for each day, so unchanged days aren't sent again
 *  and a day changed on this phone isn't overwritten by its older copy. */
const hkey = (uid: string) => 't1:cloudhash:' + uid;
const readHashes = (uid: string): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(hkey(uid)) || '{}') ?? {};
  } catch {
    return {};
  }
};
const writeHashes = (uid: string, h: Record<string, string>) => {
  try {
    localStorage.setItem(hkey(uid), JSON.stringify(h));
  } catch {
    /* storage full: the next backup just resends */
  }
};
const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + ':' + s.length;
};
const metaJson = () => JSON.stringify({ settings: allSettings(), meals: allMeals(), templates: allTemplates() });
const errCode = (e: unknown) => (e as { code?: string })?.code;

/** Adds anything in your account's backup that isn't on this phone. Returns how many entries were added. */
export const restoreBackup = async (): Promise<number> => {
  const uid = state.uid;
  if (!uid) throw new Error('Sign in first.');
  const { fs, db } = await load();
  const known = readHashes(uid);
  let added = 0;
  try {
    const snap = await fs.getDocs(fs.collection(db, 'backups', uid, 'days'));
    const incoming: unknown[] = [];
    snap.forEach((d) => {
      const j = d.data().json;
      if (typeof j !== 'string' || known[d.id] === hash(j)) return;
      try {
        incoming.push(JSON.parse(j));
      } catch {
        /* skip a damaged day */
      }
    });
    if (incoming.length) added += mergeDays(incoming).added;
    const meta = await fs.getDoc(fs.doc(db, 'backups', uid));
    const mj = meta.exists() ? meta.data().json : null;
    if (typeof mj === 'string' && known._meta !== hash(mj)) {
      const m = JSON.parse(mj);
      added += mergeSaved(m?.meals, m?.templates);
      const g = allSettings().goals;
      if (!Object.values(g).some(Boolean) && m?.settings) updateSettings({ goals: cleanSettings(m.settings).goals });
    }
  } catch (e) {
    if (errCode(e) === 'permission-denied') set({ backup: 'rules' });
    throw e;
  }
  return added;
};

let backupTimer: ReturnType<typeof setTimeout> | null = null;
let backupBusy = false;
let backupAgain = false;
const scheduleBackup = (ms = 4000) => {
  if (!state.uid || !allSettings().cloudBackup || state.backup === 'rules') return;
  if (backupTimer) clearTimeout(backupTimer);
  backupTimer = setTimeout(() => {
    backupTimer = null;
    backupNow().catch(() => {});
  }, ms);
};

/** Sends every day that changed since the last backup. */
export const backupNow = async () => {
  const uid = state.uid;
  if (!uid || !allSettings().cloudBackup) return;
  if (backupBusy) return void (backupAgain = true);
  if (!navigator.onLine) return set({ backup: 'offline' });
  backupBusy = true;
  try {
    const { fs, db } = await load();
    const known = readHashes(uid);
    const days = allDays();
    const writes: [string, string | null][] = [];
    for (const [date, d] of Object.entries(days)) {
      const j = JSON.stringify(d);
      if (known[date] !== hash(j)) writes.push([date, j]);
    }
    for (const date of Object.keys(known)) if (date !== '_meta' && !days[date]) writes.push([date, null]);
    const mj = metaJson();
    const metaChanged = known._meta !== hash(mj);
    if (!writes.length && !metaChanged) return set({ backup: 'saved', backupAt: state.backupAt ?? Date.now() });
    set({ backup: 'saving' });
    for (let i = 0; i < Math.max(writes.length, 1); i += 400) {
      const batch = fs.writeBatch(db);
      const part = writes.slice(i, i + 400);
      for (const [date, j] of part) {
        const ref = fs.doc(db, 'backups', uid, 'days', date);
        if (j) batch.set(ref, { json: j, updatedAt: fs.serverTimestamp() });
        else batch.delete(ref);
      }
      if (i === 0 && metaChanged) batch.set(fs.doc(db, 'backups', uid), { json: mj, updatedAt: fs.serverTimestamp() });
      await batch.commit();
      for (const [date, j] of part) {
        if (j) known[date] = hash(j);
        else delete known[date];
      }
      if (i === 0 && metaChanged) known._meta = hash(mj);
      writeHashes(uid, known);
    }
    if (state.uid === uid) set({ backup: 'saved', backupAt: Date.now() });
  } catch (e) {
    set({ backup: errCode(e) === 'permission-denied' ? 'rules' : navigator.onLine ? 'error' : 'offline' });
    throw e;
  } finally {
    backupBusy = false;
    if (backupAgain) {
      backupAgain = false;
      scheduleBackup(1000);
    }
  }
};

let firstFor = '';
/** On sign-in: bring in anything from the account this phone doesn't have, then back up. */
const firstBackup = async (uid: string) => {
  if (firstFor === uid || !allSettings().cloudBackup) return;
  firstFor = uid;
  set({ backup: 'idle' });
  try {
    await restoreBackup();
    await backupNow();
  } catch {
    /* the status shows what went wrong; it tries again on the next change */
  }
};

/** Turns the backup on or off. Off stops sending; what's already in the account stays until you delete it. */
export const setCloudBackup = (on: boolean) => {
  updateSettings({ cloudBackup: on });
  if (!on) {
    if (backupTimer) clearTimeout(backupTimer);
    return set({ backup: 'off' });
  }
  if (state.uid) {
    firstFor = '';
    firstBackup(state.uid);
  }
};

/** Removes the copy in your account. The entries on this phone stay. */
export const deleteBackup = async () => {
  const uid = state.uid;
  if (!uid) return;
  const { fs, db } = await load();
  const snap = await fs.getDocs(fs.collection(db, 'backups', uid, 'days'));
  const ids = snap.docs.map((d) => d.id);
  for (let i = 0; i < ids.length; i += 400) {
    const batch = fs.writeBatch(db);
    for (const id of ids.slice(i, i + 400)) batch.delete(fs.doc(db, 'backups', uid, 'days', id));
    await batch.commit();
  }
  await fs.deleteDoc(fs.doc(db, 'backups', uid));
  writeHashes(uid, {});
  set({ backupAt: null });
};

subscribeStore(() => scheduleBackup());
addEventListener('online', () => scheduleBackup(800));
document.addEventListener('visibilitychange', () => {
  // iOS may close the app soon after it's hidden, so send pending changes right away.
  if (document.visibilityState === 'hidden' && backupTimer) {
    clearTimeout(backupTimer);
    backupTimer = null;
    backupNow().catch(() => {});
  }
});

// ---- Weekly challenge: days trained and PR jump, Monday to Sunday ----
export type BoardRow = { uid: string; name: string; mine: boolean; days: number | null; prGain: number | null };
export const loadBoard = async (): Promise<BoardRow[]> => {
  if (!state.uid || !state.username) return [];
  const me = state.uid;
  const mine = buildShared(state.username, allDays(), { ...allSettings(), share: { ...allSettings().share, week: true } }).week!;
  const start = mine.start;
  const friends = state.links.filter((l) => l.status === 'accepted').slice(0, 40);
  const rows = await Promise.all(
    friends.map(async (l): Promise<BoardRow> => {
      const uid = l.from === me ? l.to : l.from;
      const p = await getProfile(uid).catch(() => null);
      const name = p?.username || (l.from === me ? l.toName : l.fromName);
      if (!p?.week) return { uid, name, mine: false, days: null, prGain: null };
      const now = p.week.start === start;
      return { uid, name, mine: false, days: now ? p.week.days : 0, prGain: now ? p.week.prGain : 0 };
    })
  );
  return [{ uid: me, name: state.username, mine: true, days: mine.days, prGain: mine.prGain }, ...rows];
};
