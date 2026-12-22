import { useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import { TOOLS } from "./lessons.js";

/* The digital side: one line per tool, with what it sees in the town right now. */
const SEES = {
  "one-depot": (s) => (s.broke.road === true ? [s.has.depot2 ? "Road blocked, going around" : "Road blocked", !s.has.depot2] : ["All roads are open"]),
  "two-farms": (s) => (s.broke.halt ? [s.has.source2 ? "One source closed, one works" : "The only source is closed", !s.has.source2] : ["All farms are working"]),
  stockroom: (s) => (s.shops.some((n) => n === 0) ? ["A shelf is empty", true] : ["Every shelf has boxes"]),
  "a-little-more": (s) => (s.extra[1] > 1 ? ["Orders grow far too big", true] : ["Orders match the sales"]),
  "narrow-canal": (s) => (s.broke.canal === true ? [s.has.route2 ? "Ships take the long way" : "Ships are waiting", !s.has.route2] : ["Ships are on their way"]),
  "which-box": (s) => (s.broke.bad ? [s.has.codes ? "Bad boxes found" : "Bad box, but which one?", !s.has.codes] : ["Every box has a code"]),
  "screen-says-full": (s) => (s.broke.blind && !s.has.tags ? ["Screen and shelf don't match", true] : ["Screen and shelf match"]),
  "big-storm": (s) => (s.broke.dark ? ["Running on the saved copy"] : ["Saved copy is ready"]),
};
const GUARD = { "a-little-more": "shared", "narrow-canal": "route2", "which-box": "codes", "screen-says-full": "tags", "big-storm": "backup" };

export default function ControlTower({ scene, upTo, isNew, left }) {
  const [sim, setSim] = useState(null);
  useEffect(() => {
    const look = () => { const s = scene.current?.sim; if (s) setSim({ has: { ...s.has }, broke: { ...s.broke }, shops: [...s.shops], extra: [...s.extra] }); };
    look();
    const id = setInterval(look, 400);
    return () => clearInterval(id);
  }, [scene]);
  if (!sim) return null;
  const off = sim.broke.dark && !sim.has.backup;
  return (
    <aside className={`tn-tower${left ? " left" : ""}`} aria-label="Live view">
      <h2>{off ? "No signal" : "Live view"}</h2>
      <ul>
        {TOOLS.filter((t) => t.n <= upTo).map((t) => {
          const have = !GUARD[t.id] || sim.has[GUARD[t.id]] || t.n === upTo;
          const [text, bad] = off ? ["No data", true] : have ? SEES[t.id](sim) : ["Not installed"];
          return (
            <li key={t.id} className={`${bad ? "bad" : have ? "ok" : "none"}${t.id === isNew ? " new" : ""}`}>
              <Icon name={t.icon} size={17} />
              <span><b>{t.name}{t.id === isNew && <em>New</em>}</b>{text}</span>
              <Icon name={bad ? "alert" : have ? "check" : "dot"} size={15} strokeWidth={3} />
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
