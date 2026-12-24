import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
};

/** An iOS-style sheet that slides up, can be dragged down to close, and
 *  stays above the keyboard. Close it by calling the close function it passes
 *  to the parent through `onClose` (after its slide-down finishes). */
export function Sheet({
  title,
  onClose,
  children,
  left,
  right,
  footer,
  tall,
}: Props) {
  const [closing, setClosing] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);

  const close = useCallback(() => {
    if (closing) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    setClosing(true);
    setTimeout(onClose, 260);
  }, [closing, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [close]);

  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,input")) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !sheet.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    sheet.current.style.animation = "none";
    sheet.current.style.transform = `translateY(${d.dy}px)`;
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !sheet.current) return;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    const s = sheet.current;
    if (d.dy > 110 || v > 0.6) {
      s.style.transition = "transform .24s cubic-bezier(.32,.72,0,1)";
      s.style.transform = "translateY(100%)";
      (document.activeElement as HTMLElement | null)?.blur?.();
      setTimeout(onClose, 230);
    } else {
      s.style.transition = "transform .3s cubic-bezier(.32,.72,0,1)";
      s.style.transform = "";
      setTimeout(() => s && (s.style.transition = ""), 320);
    }
  };

  return createPortal(
    <div
      className={"sheetwrap" + (closing ? " closing" : "")}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="backdrop" onClick={close} />
      <div className={"sheet" + (tall ? " tall" : "")} ref={sheet}>
        <div
          className="sheethead"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <div className="grabber" />
          <div className="sheettitle">
            <div className="side">
              {left ?? (
                <button className="textbtn" onClick={close}>
                  Cancel
                </button>
              )}
            </div>
            <h2>{title}</h2>
            <div className="side">{right}</div>
          </div>
        </div>
        <div className="sheetbody">{children}</div>
        {footer && <div className="sheetfoot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Lets content inside a sheet close it with the slide-down animation. */
export const useSheetClose = () => {
  const [open, setOpen] = useState(false);
  return { open, show: () => setOpen(true), hide: () => setOpen(false) };
};
