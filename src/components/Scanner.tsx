import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Sheet';
import { readCode, warmUp } from '../lib/scan';

type Status = 'starting' | 'live' | 'denied' | 'nocamera' | 'failed' | 'reading';

/** Camera barcode scanner. Hands back the digits; the search does the lookup. */
export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>('starting');
  const [miss, setMiss] = useState('');
  const done = useRef(false);

  const finish = (code: string) => {
    if (done.current) return;
    done.current = true;
    navigator.vibrate?.(30);
    onCode(code);
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = async () => {
      const v = video.current;
      if (stopped || done.current || !v || !ctx || v.readyState < 2) {
        if (!stopped) timer = window.setTimeout(tick, 200);
        return;
      }
      // Read the middle band of the picture, where the guide is, at a size ZXing handles quickly.
      const w = v.videoWidth;
      const h = v.videoHeight;
      const cw = Math.round(w * 0.86);
      const ch = Math.round(Math.min(h * 0.5, cw * 0.6));
      const scale = Math.min(1, 960 / cw);
      canvas.width = Math.round(cw * scale);
      canvas.height = Math.round(ch * scale);
      ctx.drawImage(v, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
      try {
        const code = await readCode(ctx.getImageData(0, 0, canvas.width, canvas.height));
        if (code) return finish(code);
      } catch {
        /* one bad frame; keep going */
      }
      if (!stopped) timer = window.setTimeout(tick, 120);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setStatus('nocamera');
      try {
        const [s] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
          }),
          warmUp()
        ]);
        stream = s;
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = s;
        await v.play().catch(() => {});
        setStatus('live');
        tick();
      } catch (e) {
        const name = (e as DOMException)?.name;
        setStatus(
          name === 'NotAllowedError' || name === 'SecurityError'
            ? 'denied'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'nocamera'
              : 'failed'
        );
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const fromPhoto = async (f: File | undefined) => {
    if (!f) return;
    setMiss('');
    const was = status;
    setStatus('reading');
    try {
      const code = await readCode(f);
      if (code) return finish(code);
      setMiss('No barcode found in that photo. Try again closer, with the barcode flat and in focus.');
    } catch {
      setMiss('That photo couldn\u2019t be read. Try another one.');
    }
    setStatus(was === 'reading' ? 'failed' : was);
  };

  return (
    <Sheet title="Scan a barcode" onClose={onClose} tall>
      <div className="stack">
        <div className={'scanview' + (status === 'live' ? ' live' : '')}>
          <video ref={video} playsInline muted autoPlay aria-label="Camera" />
          {status === 'live' && <div className="scanguide" aria-hidden="true" />}
          {status !== 'live' && (
            <p className="scanmsg">
              {status === 'starting' || status === 'reading'
                ? status === 'reading'
                  ? 'Reading the photo…'
                  : 'Starting the camera…'
                : status === 'denied'
                  ? 'Tracker isn’t allowed to use the camera. Close and open Tracker, then tap Allow when it asks. You can also take a photo below.'
                  : status === 'nocamera'
                    ? 'No camera is available here. You can take a photo below, or type the number.'
                    : 'The camera didn’t start. You can take a photo below, or type the number.'}
            </p>
          )}
        </div>
        {status === 'live' && (
          <p className="hint" style={{ textAlign: 'center' }}>
            Hold the barcode inside the box. It reads by itself.
          </p>
        )}
        {miss && <p className="formmsg">{miss}</p>}
        <label className="btn quiet wide">
          Take a photo instead
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => fromPhoto(e.target.files?.[0])} />
        </label>
      </div>
    </Sheet>
  );
}
