import { dayTitle, isDay, shiftDay, shortDay, today } from "../lib/date";
import { IconLeft, IconRight } from "./Icons";

/** The day title in the dark band, with arrows and a tap-to-pick date. */
export function DayNav({
  day,
  setDay,
}: {
  day: string;
  setDay: (d: string) => void;
}) {
  const t = today();
  const title = dayTitle(day);
  return (
    <div className="bandtop">
      <div className="daypick">
        <h1>{title}</h1>
        <small>
          {title === shortDay(day) ? yearIfNotThis(day) : shortDay(day)}
        </small>
        <input
          type="date"
          aria-label="Pick a day"
          value={day}
          onChange={(e) => isDay(e.target.value) && setDay(e.target.value)}
        />
      </div>
      {day !== t && (
        <button className="todaypill" onClick={() => setDay(t)}>
          Today
        </button>
      )}
      <button
        className="iconbtn"
        aria-label="Previous day"
        onClick={() => setDay(shiftDay(day, -1))}
      >
        <IconLeft />
      </button>
      <button
        className="iconbtn"
        aria-label="Next day"
        onClick={() => setDay(shiftDay(day, 1))}
      >
        <IconRight />
      </button>
    </div>
  );
}

const yearIfNotThis = (d: string) => {
  const y = Number(d.slice(0, 4));
  return y === new Date().getFullYear() ? "\u00a0" : String(y);
};
