const pad = (n: number) => String(n).padStart(2, "0");

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const toDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const shiftDay = (s: string, n: number) => {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const isDay = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

export const dayTitle = (s: string) => {
  const t = today();
  if (s === t) return "Today";
  if (s === shiftDay(t, -1)) return "Yesterday";
  if (s === shiftDay(t, 1)) return "Tomorrow";
  return toDate(s).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};
export const shortDay = (s: string) =>
  toDate(s).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
export const timeNow = () =>
  new Date().toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
