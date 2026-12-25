import { useEffect, useState } from 'react';
import { toast } from './Toast';
import { useStore } from '../lib/store';
import { backupNow, deleteBackup, explain, restoreBackup, setCloudBackup, useCloud } from '../lib/cloud/cloud';

const ago = (t: number) => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/** The cloud backup rows in Settings: a private copy of everything in your account. */
export function CloudBackup() {
  const cloud = useCloud();
  const on = useStore((s) => s.settings.cloudBackup);
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!cloud.configured) return null;
  if (!cloud.uid)
    return (
      <div className="row">
        <div className="rowmain">
          <p>Back up to your account</p>
          <small>Sign in on the Friends tab, and your entries back up by themselves.</small>
        </div>
      </div>
    );

  const status = !on
    ? 'Off. Entries are saved only on this iPhone.'
    : cloud.backup === 'saving' || cloud.backup === 'idle'
      ? 'Backing up…'
      : cloud.backup === 'offline'
        ? 'Waiting for a connection'
        : cloud.backup === 'rules'
          ? 'Needs the updated Firebase rules to start'
          : cloud.backup === 'error'
            ? 'Couldn’t back up. It tries again on your next change.'
            : cloud.backupAt
              ? `Backed up ${ago(cloud.backupAt)}`
              : 'On';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(explain(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <label className="row toggle">
        <div className="rowmain">
          <p>Back up to your account</p>
          <small>{status}</small>
        </div>
        <input type="checkbox" role="switch" checked={on} onChange={(e) => setCloudBackup(e.target.checked)} aria-label="Back up to your account" />
        <span className="switch" aria-hidden="true" />
      </label>
      {on && (
        <button
          className="rowbtn"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const n = await restoreBackup();
              await backupNow();
              toast(n ? `Restored ${n} ${n === 1 ? 'entry' : 'entries'}` : 'This iPhone already has everything in your backup');
            })
          }
        >
          <div className="rowmain">
            <p>Restore from your account</p>
            <small>Adds anything missing on this iPhone, and deletes nothing</small>
          </div>
        </button>
      )}
      {!on && (
        <button
          className="rowbtn"
          disabled={busy}
          onClick={() => {
            if (!armed) return setArmed(true);
            run(async () => {
              await deleteBackup();
              setArmed(false);
              toast('Deleted the copy in your account');
            });
          }}
        >
          <div className="rowmain">
            <p style={{ color: 'var(--danger)' }}>{armed ? 'Tap again to delete it' : 'Delete the copy in your account'}</p>
            <small>Entries on this iPhone stay</small>
          </div>
        </button>
      )}
    </>
  );
}
