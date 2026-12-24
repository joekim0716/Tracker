import { num, r1 } from "./num";
import type { FoodChoice } from "./types";

/**
 * Packaged foods from Open Food Facts (openfoodfacts.org), a free, open
 * database that needs no account or key. Data is shared under the Open
 * Database License, and the app credits it in Settings.
 */
const FIELDS =
  "code,product_name,product_name_en,brands,quantity,serving_size,serving_quantity,nutriments";
const HOSTS = [
  "https://us.openfoodfacts.org",
  "https://world.openfoodfacts.org",
];
const cache = new Map<string, FoodChoice[]>();

export class LookupError extends Error {
  constructor(public kind: "offline" | "busy" | "failed") {
    super(kind);
  }
}

const getJson = async (url: string, signal?: AbortSignal) => {
  if (!navigator.onLine) throw new LookupError("offline");
  // One controller for both a 12 second limit and the caller's cancel, which
  // works on older iOS versions too.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  const stop = () => ctl.abort();
  signal?.addEventListener("abort", stop);
  let res: Response;
  try {
    res = await fetch(url, {
      signal: ctl.signal,
      headers: { Accept: "application/json" },
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new LookupError(navigator.onLine ? "failed" : "offline");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
  if (res.status === 429 || res.status === 503) throw new LookupError("busy");
  if (!res.ok) throw new LookupError("failed");
  return res.json();
};

const toChoice = (p: any): FoodChoice | null => {
  const n = p?.nutriments ?? {};
  const kcal = num(n["energy-kcal_100g"]) || num(n["energy_100g"]) / 4.184;
  if (!kcal) return null;
  const name = String(p.product_name_en || p.product_name || "").trim();
  if (!name) return null;
  const brand = String(p.brands || "")
    .split(",")[0]
    .trim();
  const portions: FoodChoice["portions"] = [];
  const sq = num(p.serving_quantity);
  if (sq && sq < 2000)
    portions.push({
      label: `1 serving (${String(p.serving_size || sq + " g").slice(0, 30)})`,
      g: sq,
    });
  portions.push({ label: "100 g", g: 100 });
  return {
    key: "off:" + String(p.code || name),
    name: name.slice(0, 80),
    detail:
      [brand, p.quantity].filter(Boolean).join(" · ").slice(0, 60) || undefined,
    per100: {
      cal: Math.round(kcal),
      p: r1(num(n.proteins_100g)),
      c: r1(num(n.carbohydrates_100g)),
      f: r1(num(n.fat_100g)),
    },
    portions,
    source: "packaged",
  };
};

const dedupe = (list: FoodChoice[]) => {
  const seen = new Set<string>();
  return list.filter((f) => {
    const k = (f.name + "|" + (f.detail ?? "")).toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/** Search by name, or by barcode number when the search is all digits. */
export const searchPackaged = async (
  q: string,
  signal?: AbortSignal,
): Promise<FoodChoice[]> => {
  const query = q.trim();
  const key = query.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;

  let out: FoodChoice[] = [];
  if (/^\d{8,14}$/.test(query)) {
    const j = await getJson(
      `${HOSTS[1]}/api/v2/product/${query}.json?fields=${FIELDS}`,
      signal,
    );
    const c = j?.status === 1 ? toChoice(j.product) : null;
    out = c ? [c] : [];
  } else {
    for (const host of HOSTS) {
      const url = `${host}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}`;
      const j = await getJson(url, signal);
      out = dedupe([
        ...out,
        ...((j?.products ?? []).map(toChoice).filter(Boolean) as FoodChoice[]),
      ]);
      if (out.length >= 6) break;
    }
  }
  cache.set(key, out.slice(0, 24));
  return out.slice(0, 24);
};
