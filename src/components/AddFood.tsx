import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { Seg, Stepper, NumField, Field } from "./Controls";
import { IconLeft, IconRight, IconSearch, IconX } from "./Icons";
import { toast } from "./Toast";
import { searchCommon } from "../lib/foods";
import { LookupError, searchPackaged } from "../lib/packaged";
import { addFood, forgetRecent, useStore } from "../lib/store";
import { dayTitle, timeNow, today } from "../lib/date";
import { fmt, itemTotals, num, r0, r1, uid } from "../lib/num";
import type { FoodChoice, FoodItem } from "../lib/types";

type Pick = FoodChoice & { fixed?: boolean; recentKey?: string };
type Pane =
  { kind: "search" } | { kind: "manual" } | { kind: "amount"; food: Pick };

export function AddFood({
  day,
  onClose,
}: {
  day: string;
  onClose: () => void;
}) {
  const [pane, setPane] = useState<Pane>({ kind: "search" });
  const [back, setBack] = useState(false);
  const [query, setQuery] = useState("");
  const go = (p: Pane, isBack = false) => {
    setBack(isBack);
    setPane(p);
  };
  const where = day === today() ? "Today" : dayTitle(day);

  const done = (
    items: FoodItem[],
    text: string,
    source: FoodChoice["source"],
  ) => {
    const r = addFood(day, {
      id: uid(),
      text: text.slice(0, 300),
      time: timeNow(),
      ts: Date.now(),
      items,
      source,
    });
    const cal = r0(itemTotals(items).cal);
    toast(
      r === "ok"
        ? `Added ${fmt(cal)} cal${day === today() ? "" : " to " + where}`
        : r === "full"
          ? "Your phone\u2019s storage for this app is full."
          : "That didn\u2019t save. Try again.",
    );
    if (r === "ok") onClose();
  };

  return (
    <Sheet
      title={pane.kind === "amount" ? "Amount" : "Add food"}
      onClose={onClose}
      tall
      left={
        pane.kind === "amount" ? (
          <button
            className="textbtn"
            onClick={() => go({ kind: "search" }, true)}
          >
            <IconLeft /> Back
          </button>
        ) : undefined
      }
    >
      {pane.kind === "amount" ? (
        <Amount
          key={pane.food.key}
          food={pane.food}
          where={where}
          onBack={() => go({ kind: "search" }, true)}
          onAdd={done}
        />
      ) : (
        <div className={"pane" + (back ? " back" : "")} key={pane.kind}>
          <Seg
            label="How to add"
            value={pane.kind}
            onChange={(v) => go({ kind: v } as Pane, v === "search")}
            options={[
              { v: "search", label: "Search" },
              { v: "manual", label: "Enter numbers" },
            ]}
          />
          {pane.kind === "search" ? (
            <Search
              query={query}
              setQuery={setQuery}
              onPick={(food) => go({ kind: "amount", food })}
            />
          ) : (
            <Manual where={where} onAdd={done} />
          )}
        </div>
      )}
    </Sheet>
  );
}

function Search({
  query,
  setQuery,
  onPick,
}: {
  query: string;
  setQuery: (q: string) => void;
  onPick: (f: Pick) => void;
}) {
  const recent = useStore((s) => s.recent);
  const common = useMemo(() => searchCommon(query), [query]);
  const [packaged, setPackaged] = useState<{
    q: string;
    list: FoodChoice[];
    state: "idle" | "loading" | "done" | "offline" | "busy" | "failed";
  }>({ q: "", list: [], state: "idle" });
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setPackaged({ q, list: [], state: "idle" });
      return;
    }
    const ctl = new AbortController();
    setPackaged((p) => ({ ...p, q, state: "loading" }));
    const t = setTimeout(() => {
      searchPackaged(q, ctl.signal)
        .then((list) => setPackaged({ q, list, state: "done" }))
        .catch((e) => {
          if (ctl.signal.aborted) return;
          setPackaged({
            q,
            list: [],
            state: e instanceof LookupError ? e.kind : "failed",
          });
        });
    }, 650);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [query]);

  const q = query.trim();
  const recentMatches = recent
    .filter((r) => !q || r.label.toLowerCase().includes(q.toLowerCase()))
    .slice(0, q ? 4 : 12);

  return (
    <>
      <div className="search" style={{ marginTop: 14 }}>
        <IconSearch />
        <input
          ref={input}
          className="input"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          placeholder="Search foods or a barcode number"
          value={query}
          onChange={(e) => setQuery(e.target.value.slice(0, 80))}
          onKeyDown={(e) =>
            e.key === "Enter" && (e.target as HTMLInputElement).blur()
          }
        />
        {query && (
          <button
            className="clear"
            aria-label="Clear search"
            onClick={() => (setQuery(""), input.current?.focus())}
          >
            <IconX />
          </button>
        )}
      </div>

      {recentMatches.length > 0 && (
        <>
          <div className="grouplabel">Recent</div>
          <div className="list">
            {recentMatches.map((r) => {
              const t = itemTotals(r.items);
              return (
                <button
                  key={r.key}
                  className="rowbtn"
                  onClick={() =>
                    onPick({
                      key: "recent:" + r.key,
                      recentKey: r.key,
                      name: r.label,
                      detail:
                        r.items
                          .map((i) => i.amount)
                          .filter(Boolean)
                          .join(", ") || undefined,
                      per100: { cal: t.cal, p: t.p, c: t.c, f: t.f },
                      portions: [{ label: "Same as before", g: 100 }],
                      source: "recent",
                      fixed: true,
                    })
                  }
                >
                  <div className="rowmain">
                    <p>{r.label}</p>
                    <small>
                      {r0(t.p)} g protein · {r0(t.c)} g carbs · {r0(t.f)} g fat
                    </small>
                  </div>
                  <div className="rowend">
                    {fmt(t.cal)}
                    <small>cal</small>
                  </div>
                  <IconRight className="chev" />
                </button>
              );
            })}
          </div>
        </>
      )}

      {q && (
        <>
          <div className="grouplabel">Common foods</div>
          {common.length ? (
            <div className="list">
              {common.map((f) => (
                <ChoiceRow key={f.key} f={f} onPick={onPick} />
              ))}
            </div>
          ) : (
            <p className="notice">
              No common food matches. Try a simpler word, like “rice” or
              “chicken.”
            </p>
          )}

          {q.length >= 3 && (
            <>
              <div className="grouplabel">
                Packaged foods{" "}
                {packaged.state === "loading" && (
                  <span className="spinner" aria-label="Searching" />
                )}
              </div>
              {packaged.state === "done" && packaged.list.length > 0 && (
                <div className="list">
                  {packaged.list.map((f) => (
                    <ChoiceRow key={f.key} f={f} onPick={onPick} />
                  ))}
                </div>
              )}
              {packaged.state === "done" && !packaged.list.length && (
                <p className="notice">
                  No packaged food found for “{packaged.q}.”
                </p>
              )}
              {packaged.state === "offline" && (
                <p className="notice">
                  You’re offline, so packaged foods can’t be searched. Common
                  foods and Enter numbers still work.
                </p>
              )}
              {packaged.state === "busy" && (
                <p className="notice">
                  The packaged food database is busy. Wait a moment, then search
                  again.
                </p>
              )}
              {packaged.state === "failed" && (
                <p className="notice">
                  The packaged food database didn’t answer. You can still use
                  common foods or Enter numbers.
                </p>
              )}
            </>
          )}
        </>
      )}

      {!q && !recentMatches.length && (
        <p className="hint" style={{ marginTop: 18 }}>
          Search for a food to see its calories, protein, carbs and fat. Foods
          you add show up here next time.
        </p>
      )}
    </>
  );
}

function ChoiceRow({
  f,
  onPick,
}: {
  f: FoodChoice;
  onPick: (f: Pick) => void;
}) {
  const p = f.portions[0];
  const cal = (f.per100.cal * p.g) / 100;
  return (
    <button className="rowbtn" onClick={() => onPick(f)}>
      <div className="rowmain">
        <p>{f.name}</p>
        <small>{[f.detail, p.label].filter(Boolean).join(" · ")}</small>
      </div>
      <div className="rowend">
        {fmt(cal)}
        <small>cal</small>
      </div>
      <IconRight className="chev" />
    </button>
  );
}

function Amount({
  food,
  where,
  onBack,
  onAdd,
}: {
  food: Pick;
  where: string;
  onBack: () => void;
  onAdd: (
    items: FoodItem[],
    text: string,
    source: FoodChoice["source"],
  ) => void;
}) {
  const [portion, setPortion] = useState(0); // index into portions, or -1 for grams
  const [qty, setQty] = useState("1");
  const [grams, setGrams] = useState(String(food.portions[0]?.g ?? 100));
  const g =
    portion < 0 ? num(grams) : num(qty) * (food.portions[portion]?.g ?? 100);
  const k = g / 100;
  const n = {
    cal: r0(food.per100.cal * k),
    p: r1(food.per100.p * k),
    c: r1(food.per100.c * k),
    f: r1(food.per100.f * k),
  };
  const amount =
    portion < 0
      ? `${r0(g)} g`
      : food.fixed
        ? num(qty) === 1
          ? (food.detail ?? "")
          : `${trim(num(qty))} × ${food.detail ?? "same as before"}`
        : `${trim(num(qty))} × ${food.portions[portion].label}`;

  return (
    <div className="pane stack">
      <div className="foodtitle">
        <h3>{food.name}</h3>
        {food.detail && <p>{food.detail}</p>}
      </div>
      {!food.fixed && (
        <div className="chips" role="group" aria-label="Portion">
          {food.portions.map((p, i) => (
            <button
              key={p.label}
              className="chip"
              aria-pressed={portion === i}
              onClick={() => setPortion(i)}
            >
              {p.label}
            </button>
          ))}
          {!food.portions.some((p) => p.label === "100 g") && (
            <button
              className="chip"
              aria-pressed={portion < 0}
              onClick={() => setPortion(-1)}
            >
              Grams
            </button>
          )}
        </div>
      )}
      {portion < 0 ? (
        <Field label="Grams">
          <Stepper label="grams" value={grams} onChange={setGrams} step={10} />
        </Field>
      ) : (
        <Field label={food.fixed ? "Servings" : "How many"}>
          <Stepper label="servings" value={qty} onChange={setQty} step={0.5} />
        </Field>
      )}
      <div className="nutri" aria-live="polite">
        <div>
          <b>{fmt(n.cal)}</b>
          <span>cal</span>
        </div>
        <div>
          <b>{r0(n.p)}</b>
          <span>protein g</span>
        </div>
        <div>
          <b>{r0(n.c)}</b>
          <span>carbs g</span>
        </div>
        <div>
          <b>{r0(n.f)}</b>
          <span>fat g</span>
        </div>
      </div>
      <button
        className="btn primary wide"
        disabled={!g}
        onClick={() =>
          onAdd([{ name: food.name, amount, ...n }], food.name, food.source)
        }
      >
        Add to {where}
      </button>
      <p className="hint">
        {food.source === "common"
          ? "Based on USDA averages, so close but not exact."
          : food.source === "packaged"
            ? "From the package label in Open Food Facts, which anyone can edit."
            : "The same numbers as last time."}
      </p>
      {food.recentKey && (
        <button
          className="btn danger"
          onClick={() => {
            forgetRecent(food.recentKey!);
            onBack();
          }}
        >
          Remove from Recent
        </button>
      )}
    </div>
  );
}

const trim = (x: number) => String(Math.round(x * 100) / 100);

function Manual({
  where,
  onAdd,
}: {
  where: string;
  onAdd: (
    items: FoodItem[],
    text: string,
    source: FoodChoice["source"],
  ) => void;
}) {
  const [name, setName] = useState("");
  const [v, setV] = useState({ cal: "", p: "", c: "", f: "" });
  const ok = name.trim() || num(v.cal);
  const set = (k: keyof typeof v) => (x: string) =>
    setV((o) => ({ ...o, [k]: x }));
  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <Field label="Food">
        <input
          className="input"
          value={name}
          placeholder="Mom’s fish cakes, 15 small"
          autoComplete="off"
          enterKeyHint="next"
          onChange={(e) => setName(e.target.value.slice(0, 80))}
        />
      </Field>
      <div className="grid2">
        <NumField label="Calories" value={v.cal} onChange={set("cal")} />
        <NumField label="Protein" suffix="g" value={v.p} onChange={set("p")} />
        <NumField label="Carbs" suffix="g" value={v.c} onChange={set("c")} />
        <NumField label="Fat" suffix="g" value={v.f} onChange={set("f")} />
      </div>
      <button
        className="btn primary wide"
        disabled={!ok}
        onClick={() => {
          const item = {
            name: name.trim() || "Food",
            amount: "",
            cal: r0(num(v.cal)),
            p: r1(num(v.p)),
            c: r1(num(v.c)),
            f: r1(num(v.f)),
          };
          onAdd([item], item.name, "manual");
        }}
      >
        Add to {where}
      </button>
      <p className="hint">
        Use this for homemade food or anything the search doesn’t have. It’s
        saved to Recent, so next time it’s one tap.
      </p>
    </div>
  );
}
