import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { toast } from './components/Toast';
import './styles/global.css';

const version = __APP_VERSION__;

// Lets iOS show pressed states (:active) on buttons and rows.
document.addEventListener('touchstart', () => {}, { passive: true });

// iOS ignores "no zoom" in the viewport tag, so stop pinch and double-tap zoom here.
document.addEventListener('gesturestart', (e) => e.preventDefault());
let lastTouch = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    const t = e.target as HTMLElement;
    if (now - lastTouch < 320 && !t.closest('input,textarea')) e.preventDefault();
    lastTouch = now;
  },
  { passive: false }
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App version={version} />
  </StrictMode>
);

/**
 * Updates: when a new version is published, the app downloads it in the
 * background and offers a one-tap refresh. Nothing has to be reinstalled.
 * It also checks for an update each time the app comes back to the screen.
 */
if ('serviceWorker' in navigator) {
  const update = registerSW({
    onNeedRefresh() {
      toast('A new version is ready', { label: 'Update', run: () => update(true) }, 0);
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => document.visibilityState === 'visible' && navigator.onLine && reg.update().catch(() => {});
      document.addEventListener('visibilitychange', check);
      setInterval(check, 60 * 60 * 1000);
    }
  });
}
