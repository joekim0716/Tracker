import { useSyncExternalStore } from 'react';
import { cloudConfig, USE_EMULATOR } from './config';
import { buildShared, type SharedPR, type SharedProfile } from './share';
import { prKey } from '../streaks';
import { allDays, allSettings, subscribe as subscribeStore } from '../store';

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
  oldRules: boolean; // the database's rules predate streaks and reactions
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
  oldRules: false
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
        set({ ready: true, uid: null, email: null, username: null, links: [] });
        return;
      }
      localStorage.setItem('t1:signedin', '1');
      set({ uid: u.uid, email: u.email });
      await loadUsername(u.uid);
      set({ ready: true });
      watchLinks(u.uid);
      schedulePublish(0);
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
    try {
      await fs.setDoc(fs.doc(db, 'profiles', state.uid), { ...shared, updatedAt: fs.serverTimestamp() });
      if (state.oldRules && 'streak' in shared) set({ oldRules: false });
    } catch (e) {
      // Rules published before streaks existed refuse the new field: share the rest.
      if ((e as { code?: string })?.code !== 'permission-denied' || !('streak' in shared)) throw e;
      const { streak: _drop, ...rest } = shared;
      await fs.setDoc(fs.doc(db, 'profiles', state.uid), { ...rest, updatedAt: fs.serverTimestamp() });
      set({ oldRules: true });
    }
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
