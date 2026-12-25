import { allDays, allMeals, allSettings, allTemplates, mergeDays, mergeSaved, updateSettings } from './store';
import { cleanSettings } from './storage';
import { today } from './date';

const APP = 'tracker-backup';

export const backupFile = () => {
  const days = Object.values(allDays()).sort((a, b) => a.date.localeCompare(b.date));
  const data = {
    app: APP,
    version: 1,
    exported: new Date().toISOString(),
    settings: allSettings(),
    meals: allMeals(),
    templates: allTemplates(),
    days
  };
  const name = `tracker-backup-${today()}.json`;
  return {
    file: new File([JSON.stringify(data)], name, { type: 'application/json' }),
    count: days.length
  };
};

/** Shares the backup through the iPhone's share sheet (Save to Files, AirDrop,
 *  Messages…). Falls back to a download where sharing files isn't offered. */
export const exportBackup = async (): Promise<'shared' | 'downloaded' | 'cancelled'> => {
  const { file } = backupFile();
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Tracker backup' });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: file.name
  });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
};

/** Reads a backup made by this app, or a plain list of days. Nothing is
 *  deleted: entries are added to what's already on this phone. */
export const importBackup = async (file: File) => {
  if (file.size > 20_000_000) throw new Error('That file is too big to be a backup from this app.');
  let data: any;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn\u2019t a backup from this app.');
  }
  const days = Array.isArray(data) ? data : Array.isArray(data?.days) ? data.days : null;
  if (!days) throw new Error('That file isn\u2019t a backup from this app.');
  const r = mergeDays(days);
  r.added += mergeSaved(data?.meals, data?.templates);
  if (data?.settings && !Object.values(allSettings().goals).some(Boolean)) {
    const s = cleanSettings(data.settings);
    updateSettings({ goals: s.goals });
  }
  return r;
};
