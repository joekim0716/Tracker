import { CloudBackup } from '../components/CloudBackup';
import { useCloud } from '../lib/cloud/cloud';
import { useEffect, useRef, useState } from 'react';
import { Seg, NumField } from '../components/Controls';
import { toast } from '../components/Toast';
import { allSettings, updateSettings, useStore } from '../lib/store';
import { askPersist } from '../lib/storage';
import { exportBackup, importBackup } from '../lib/backup';
import { num } from '../lib/num';
import type { Goals, Theme } from '../lib/types';

export function Settings({ version }: { version: string }) {
  const settings = useStore((s) => s.settings);
  const dayCount = useStore((s) => Object.keys(s.days).length);
  const cloud = useCloud();
  const cloudOn = !!cloud.uid && settings.cloudBackup;
  const [g, setG] = useState(() => toText(settings.goals));
  const [persist, setPersist] = useState<boolean | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    navigator.storage
      ?.persisted?.()
      .then(setPersist)
      .catch(() => setPersist(null));
  }, []);

  const saveGoals = () => {
    const goals: Goals = {
      cal: num(g.cal) || undefined,
      p: num(g.p) || undefined,
      c: num(g.c) || undefined,
      f: num(g.f) || undefined,
      water: Math.min(60, Math.round(num(g.water))) || undefined
    };
    toast(updateSettings({ goals }) === 'ok' ? 'Goals saved' : 'That didn\u2019t save. Try again.');
  };
  const changed = JSON.stringify(toText(settings.goals)) !== JSON.stringify(g);

  return (
    <>
      <header className="band">
        <div className="bandtop">
          <h1>Settings</h1>
        </div>
      </header>

      <section className="section">
        <div className="sechead">
          <h2>Daily goals</h2>
        </div>
        <div className="list" style={{ padding: 14 }}>
          <div className="grid2">
            <NumField label="Calories" value={g.cal} onChange={(v) => setG({ ...g, cal: v })} placeholder="None" />
            <NumField label="Protein" suffix="g" value={g.p} onChange={(v) => setG({ ...g, p: v })} placeholder="None" />
            <NumField label="Carbs" suffix="g" value={g.c} onChange={(v) => setG({ ...g, c: v })} placeholder="None" />
            <NumField label="Fat" suffix="g" value={g.f} onChange={(v) => setG({ ...g, f: v })} placeholder="None" />
            <NumField label="Water" suffix="cups" value={g.water} onChange={(v) => setG({ ...g, water: v })} placeholder="None" />
          </div>
          <button className="btn primary wide" style={{ marginTop: 14 }} disabled={!changed} onClick={saveGoals}>
            Save goals
          </button>
        </div>
        <p className="hint">Optional. Fill in only the ones you want, and Today shows how close you are.</p>
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Appearance</h2>
        </div>
        <Seg<Theme>
          label="Appearance"
          value={settings.theme}
          onChange={(theme) => {
            updateSettings({ theme });
            applyTheme(theme);
          }}
          options={[
            { v: 'system', label: 'Automatic' },
            { v: 'light', label: 'Light' },
            { v: 'dark', label: 'Dark' }
          ]}
        />
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Rest timer</h2>
        </div>
        <Seg<string>
          label="Rest timer"
          value={String(settings.restSeconds)}
          onChange={(v) => updateSettings({ restSeconds: Number(v) })}
          options={[
            { v: '0', label: 'Off' },
            { v: '60', label: '1:00' },
            { v: '90', label: '1:30' },
            { v: '120', label: '2:00' },
            { v: '180', label: '3:00' }
          ]}
        />
        <p className="hint">Starts when you log a strength or bodyweight set. It chimes when rest is over while Tracker is open.</p>
      </section>

      <section className="section">
        <div className="sechead">
          <h2>Backup</h2>
          <span>{dayCount === 1 ? '1 day saved' : `${dayCount} days saved`}</span>
        </div>
        <div className="list">
          <CloudBackup />
          <button
            className="rowbtn"
            onClick={async () => {
              const r = await exportBackup();
              if (r === 'downloaded') toast('Backup file saved');
            }}
          >
            <div className="rowmain">
              <p>Export a backup</p>
              <small>Save it to Files, iCloud Drive or anywhere you like</small>
            </div>
          </button>
          <button className="rowbtn" onClick={() => file.current?.click()}>
            <div className="rowmain">
              <p>Import a backup</p>
              <small>Adds its entries here, and deletes nothing</small>
            </div>
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const r = await importBackup(f);
              setG(toText(allSettings().goals));
              toast(
                r.result !== 'ok'
                  ? 'Some entries didn\u2019t fit in storage'
                  : r.added
                    ? `Imported ${r.added} ${r.added === 1 ? 'entry' : 'entries'}`
                    : 'Nothing new in that backup'
              );
            } catch (err) {
              toast((err as Error).message);
            }
          }}
        />
        <p className="hint">
          {cloudOn
            ? 'Your entries are saved on this iPhone and backed up to your account, where only you can see them. Food and body weight are never shown to friends.'
            : 'Your entries are saved only on this iPhone, inside this app. Deleting the app from your Home Screen deletes them, so export a backup now and then, or sign in and turn on backup.'}
          {persist === false && (
            <>
              {' '}
              <a
                href="#"
                onClick={async (e) => {
                  e.preventDefault();
                  const ok = await askPersist();
                  setPersist(ok);
                  toast(ok ? 'Storage is now kept' : 'iOS didn\u2019t allow it yet. It usually does once the app is on your Home Screen.');
                }}
              >
                Ask iOS to keep storage
              </a>
            </>
          )}
        </p>
      </section>

      <section className="section">
        <div className="sechead">
          <h2>About</h2>
        </div>
        <div className="list">
          <div className="row">
            <div className="rowmain">
              <p>Version</p>
            </div>
            <div className="rowend" style={{ fontWeight: 500, color: 'var(--soft)' }}>
              {version}
            </div>
          </div>
          <a className="rowbtn" href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
            <div className="rowmain">
              <p>Open Food Facts</p>
              <small>Packaged food data, shared under the Open Database License</small>
            </div>
          </a>
          <div className="row">
            <div className="rowmain">
              <p>Common foods</p>
              <small>Averages based on USDA FoodData Central</small>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

const toText = (g: Goals) => ({
  cal: g.cal ? String(g.cal) : '',
  p: g.p ? String(g.p) : '',
  c: g.c ? String(g.c) : '',
  f: g.f ? String(g.f) : '',
  water: g.water ? String(g.water) : ''
});

export const applyTheme = (t: Theme) => {
  const el = document.documentElement;
  if (t === 'system') delete el.dataset.theme;
  else el.dataset.theme = t;
};
