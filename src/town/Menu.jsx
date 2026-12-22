import { useMemo } from "react";
import Icon from "../components/Icon.jsx";
import { ALL_FIXES, LESSONS } from "./lessons.js";
import { levelDone } from "./progress.js";
import { Tags, useTown } from "./useTown.jsx";
import { Bar, Pic } from "./ui.jsx";

/* The start page: the town as far as this student has built it, and all levels. Any level can be
   opened; the next one is only suggested. */
export default function Menu({ go, onBack }) {
  const next = LESSONS.find((l) => !levelDone(l.id));
  const has = useMemo(() => (next ? (next.n === 1 ? {} : next.has) : ALL_FIXES), [next]);
  const { host, card, tag } = useTown({ has, vault: !next }, 0);
  const fresh = next?.n === 1;
  return (
    <div className="tn">
      <div className="tn-3d" ref={host} aria-hidden="true" />
      <Bar back={onBack} backText="Map" />
      <section className="tn-card menu" ref={card}>
        <div className="tn-start">
          <div>
            <h1>Chain Town</h1>
            <p>{fresh ? "See how a burger gets to the shop. Then something breaks, and you fix it." : next ? "Your town grows with every level." : "You finished every level. Your town is ready for anything."}</p>
          </div>
          <button type="button" className="tn-btn big" onClick={() => go(next ? next.id : "free")}><Icon name="play" size={17} /> {fresh ? "Play" : next ? "Go on" : "Play freely"}</button>
        </div>
        <ol className="tn-levels">
          {LESSONS.map((l) => (
            <li key={l.id}>
              <button type="button" className={`tn-level${l === next ? " next" : ""}`} onClick={() => go(l.id)}>
                <span className="tn-pic"><Pic lesson={l} />{levelDone(l.id) && <i className="tn-did" aria-label="Done"><Icon name="check" size={13} strokeWidth={4} /></i>}</span>
                <span className="tn-lt"><b>{l.n}</b> {l.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="tn-row tn-more">
          <button type="button" className="tn-btn quiet" onClick={() => go("free")}><Icon name="sliders" size={16} /> Free play</button>
          <button type="button" className="tn-btn quiet" onClick={() => go("watch")}><Icon name="screen" size={16} /> Just watch</button>
          <button type="button" className="tn-btn quiet" onClick={() => go("cards")}><Icon name="layers" size={16} /> All ideas on one page</button>
        </div>
      </section>
      <Tags tag={tag} />
    </div>
  );
}
