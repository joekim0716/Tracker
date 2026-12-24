import { useState } from "react";
import { IconRight } from "../components/Icons";
import { Seg } from "../components/Controls";
import { useStore } from "../lib/store";
import { blankDay } from "../lib/storage";
import { dayTotals, fmt, r0, r1 } from "../lib/num";
import { shiftDay, shortDay, today, toDate } from "../lib/date";

type Range = "14" | "30" | "90";

export function History({ openDay }: { openDay: (d: string) => void }) {
  const days = useStore((s) => s.days);
  const goals = useStore((s) => s.settings.goals);
  const [range, setRange] = useState<Range>("14");
  const n = Number(range);
  const t = today();
  const rows = Array.from({ length: n }, (_, i) => {
    const date = shiftDay(t, -i);
    const d = days[date] ?? blankDay(date);
    return { date, d, tt: dayTotals(d) };
  });
  const logged = rows.filter((r) => r.d.foods.length);
  const avgCal = logged.length
    ? logged.reduce((a, r) => a + r.tt.cal, 0) / logged.length
    : 0;
  const avgP = logged.length
    ? logged.reduce((a, r) => a + r.tt.p, 0) / logged.length
    : 0;
  const active = rows.filter((r) => r.d.workouts.length).length;
  const max = Math.max(goals.cal ?? 0, ...rows.map((r) => r.tt.cal), 1);

  const weights = rows
    .filter((r) => r.d.weight != null)
    .map((r) => ({ x: toDate(r.date).getTime(), y: r.d.weight as number }))
    .reverse();
  const change =
    weights.length >= 2
      ? r1(weights[weights.length - 1].y - weights[0].y)
      : null;

  return (
    <>
      <header className="band">
        <div className="bandtop">
          <h1>History</h1>
        </div>
        <div style={{ marginTop: 12 }}>
          <Seg
            label="Range"
            value={range}
            onChange={setRange}
            options={[
              { v: "14", label: "2 weeks" },
              { v: "30", label: "30 days" },
              { v: "90", label: "90 days" },
            ]}
          />
        </div>
        <div className="bandstats" style={{ marginTop: 20 }}>
          <div>
            <b>{logged.length ? fmt(avgCal) : "–"}</b>avg cal
          </div>
          <div>
            <b>{logged.length ? r0(avgP) + " g" : "–"}</b>avg protein
          </div>
          <div>
            <b>{active}</b>
            {active === 1 ? "workout day" : "workout days"}
          </div>
        </div>
        <p
          className="hint"
          style={{ color: "var(--band-soft)", margin: "10px 0 0" }}
        >
          Averages count only the days with food logged.
        </p>
        {weights.length >= 2 && <Spark pts={weights} change={change} />}
      </header>

      <section className="section">
        <div className="list">
          {rows.map(({ date, d, tt }) => {
            const none =
              !d.foods.length && !d.workouts.length && d.weight == null;
            return none ? (
              <button
                key={date}
                className="rowbtn histrow quiet"
                onClick={() => openDay(date)}
              >
                <div className="rowmain">
                  <p>{date === t ? "Today" : shortDay(date)}</p>
                </div>
                <small style={{ color: "var(--faint)", fontSize: 14 }}>
                  Nothing logged
                </small>
                <IconRight className="chev" />
              </button>
            ) : (
              <button
                key={date}
                className="rowbtn histrow"
                onClick={() => openDay(date)}
              >
                <div className="rowmain">
                  <p>{date === t ? "Today" : shortDay(date)}</p>
                  <small>
                    {[
                      d.foods.length
                        ? `${r0(tt.p)} g protein`
                        : "No food logged",
                      tt.lift ? `${fmt(tt.lift)} lb` : "",
                      tt.minutes ? `${fmt(tt.minutes)} min` : "",
                      d.weight ? `${d.weight} lb body` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {d.foods.length > 0 && (
                    <div className="bar">
                      <i style={{ width: (tt.cal / max) * 100 + "%" }} />
                    </div>
                  )}
                </div>
                <div className="rowend">
                  {d.foods.length ? fmt(tt.cal) : "–"}
                  <small>cal</small>
                </div>
                <IconRight className="chev" />
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Spark({
  pts,
  change,
}: {
  pts: { x: number; y: number }[];
  change: number | null;
}) {
  const W = 300,
    H = 64,
    P = 5;
  const xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs);
  const y0 = Math.min(...ys) - 0.5,
    y1 = Math.max(...ys) + 0.5;
  const X = (x: number) => P + ((x - x0) / Math.max(1, x1 - x0)) * (W - 2 * P);
  const Y = (y: number) => P + (1 - (y - y0) / (y1 - y0)) * (H - 2 * P);
  const line = pts
    .map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`)
    .join("");
  const area = `${line}L${X(x1).toFixed(1)},${H}L${X(x0).toFixed(1)},${H}Z`;
  const last = pts[pts.length - 1];
  return (
    <div style={{ marginTop: 18 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 14,
          color: "var(--band-soft)",
        }}
      >
        <span>Body weight</span>
        <span>
          {last.y} lb
          {change != null ? ` · ${change > 0 ? "+" : ""}${change} lb` : ""}
        </span>
      </div>
      <svg
        className="spark"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Body weight from ${pts[0].y} to ${last.y} pounds`}
      >
        <path className="area" d={area} />
        <path className="line" d={line} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
