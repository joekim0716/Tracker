import { useCallback, useEffect, useRef, useState } from 'react';
import { Today } from './screens/Today';
import { Workouts } from './screens/Workouts';
import { Progress } from './screens/Progress';
import { Friends } from './screens/Friends';
import { startCloud, wasSignedIn } from './lib/cloud/cloud';
import { Settings, applyTheme } from './screens/Settings';
import { IconFriends, IconHistory, IconSettings, IconToday, IconWorkout } from './components/Icons';
import { Toaster, toast } from './components/Toast';
import { RestTimer } from './components/RestTimer';
import { Celebration } from './components/Celebrate';
import { useClockDay, useViewportVars } from './components/hooks';
import { today } from './lib/date';
import { allSettings } from './lib/store';
import { askPersist } from './lib/storage';
import { Recap } from './components/Recap';
import { markRecapSeen, recapToShow } from './lib/recap';
import { allDays } from './lib/store';

type Tab = 'today' | 'workouts' | 'progress' | 'friends' | 'settings';
const TABS: { id: Tab; label: string; Icon: typeof IconToday }[] = [
  { id: 'today', label: 'Today', Icon: IconToday },
  { id: 'workouts', label: 'Workouts', Icon: IconWorkout },
  { id: 'progress', label: 'Progress', Icon: IconHistory },
  { id: 'friends', label: 'Friends', Icon: IconFriends },
  { id: 'settings', label: 'Settings', Icon: IconSettings }
];

export function App({ version }: { version: string }) {
  useViewportVars();
  const [tab, setTab] = useState<Tab>('today');
  const now = useClockDay(today);
  const [day, setDay] = useState(now);
  const lastNow = useRef(now);
  const scrollers = useRef<Record<string, HTMLDivElement | null>>({});

  // When a new day starts while the app is open on "today", follow it.
  useEffect(() => {
    if (lastNow.current !== now) {
      setDay((d) => (d === lastNow.current ? now : d));
      lastNow.current = now;
    }
  }, [now]);

  useEffect(() => {
    applyTheme(allSettings().theme);
    askPersist();
    // Keep what friends see up to date if this phone is signed in.
    if (wasSignedIn()) startCloud();
    // Sunday evening (or Monday and Tuesday if missed), show the week's recap once.
    const t = setTimeout(() => setRecap(recapToShow(allDays())), 900);
    return () => clearTimeout(t);
  }, []);
  const [recap, setRecap] = useState<string | null>(null);

  const choose = useCallback(
    (t: Tab) => {
      // Tapping the tab you're on scrolls it back to the top, like iOS apps.
      if (t === tab) scrollers.current[t]?.scrollTo({ top: 0, behavior: 'smooth' });
      setTab(t);
    },
    [tab]
  );

  const openDay = (d: string) => {
    setDay(d);
    setTab('today');
  };

  return (
    <div className="app">
      <div className="statusbar" />
      <main className="screens">
        {TABS.map(({ id }) => (
          <div key={id} className="screen" hidden={tab !== id} ref={(el) => void (scrollers.current[id] = el)} role="tabpanel" aria-label={id}>
            {tab === id &&
              (id === 'today' ? (
                <Today day={day} setDay={setDay} onGoals={() => setTab('settings')} />
              ) : id === 'workouts' ? (
                <Workouts day={day} setDay={setDay} />
              ) : id === 'progress' ? (
                <Progress openDay={openDay} />
              ) : id === 'friends' ? (
                <Friends />
              ) : (
                <Settings version={version} />
              ))}
          </div>
        ))}
      </main>
      <nav className="tabbar" role="tablist">
        <span className="tabpill" aria-hidden="true" style={{ transform: `translateX(${TABS.findIndex((t) => t.id === tab) * 100}%)` }} />
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className="tab" role="tab" aria-selected={tab === id} onClick={() => choose(id)}>
            <Icon />
            {label}
          </button>
        ))}
      </nav>
      {recap && (
        <Recap
          start={recap}
          onClose={() => {
            markRecapSeen(recap);
            setRecap(null);
          }}
        />
      )}
      <RestTimer />
      <Celebration />
      <Toaster />
    </div>
  );
}

export { toast };
