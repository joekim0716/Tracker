import { useEffect, useState } from "react";

type T = {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
  ms?: number;
};
let push: (t: Omit<T, "id">) => void = () => {};
export const toast = (text: string, action?: T["action"], ms = 2600) =>
  push({ text, action, ms });

/** One short message at a time, just above the tab bar. */
export function Toaster() {
  const [t, setT] = useState<T | null>(null);
  useEffect(() => {
    push = (x) => setT({ ...x, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!t || !t.ms) return;
    const h = setTimeout(() => setT((c) => (c?.id === t.id ? null : c)), t.ms);
    return () => clearTimeout(h);
  }, [t]);
  if (!t) return null;
  return (
    <div
      key={t.id}
      className={"toast" + (t.action ? "" : " solo")}
      role="status"
    >
      <span>{t.text}</span>
      {t.action && (
        <button
          onClick={() => {
            t.action!.run();
            setT(null);
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  );
}
