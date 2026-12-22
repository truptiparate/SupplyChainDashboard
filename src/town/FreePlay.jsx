import { useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import ControlTower from "./ControlTower.jsx";
import { ALL_FIXES, GUARDS, TROUBLES } from "./lessons.js";
import { play } from "./sound.js";
import { Tags, useTown } from "./useTown.jsx";
import { Bar } from "./ui.jsx";

/* Free play: break anything, take any protection away, and see what the town does. */
const START = { on: {}, guard: Object.fromEntries(TROUBLES.map((t) => [t.guard, true])), last: null };
const VIEW = { road: "build", halt: "west", late: "build", bull: "town", canal: "sea", bad: "shops", blind: "shop0", dark: "town" };

export default function FreePlay({ go }) {
  const [state, setState] = useState(START);
  const [run, setRun] = useState(0);
  const [digital, setDigital] = useState(false);
  const { host, scene, side, tag, refit } = useTown({ has: ALL_FIXES, vault: true }, run);
  const { on, guard, last } = state;

  useEffect(() => { if (scene.current) scene.current.sim.free = true; }, [run, scene]);
  useEffect(() => { scene.current?.setDigital(digital); const id = setTimeout(() => refit.current(), 60); return () => clearTimeout(id); }, [digital, run, scene, refit]);
  // an unprotected trouble runs a little faster, so its damage shows sooner
  const open = TROUBLES.some((t) => on[t.key] && !guard[t.guard]);
  useEffect(() => { scene.current?.setPace(open ? 2 : 1); }, [open, run, scene]);
  // the chickens go home by themselves
  useEffect(() => {
    if (!on.late) return undefined;
    const id = setInterval(() => { if (scene.current && !scene.current.sim.broke.late) setState((s) => ({ ...s, on: { ...s.on, late: false } })); }, 500);
    return () => clearInterval(id);
  }, [on.late, scene]);

  const flip = (t) => {
    const sc = scene.current, now = !on[t.key];
    play("tap");
    if (now) sc.trouble(t.key); else sc.mend(t.key);
    sc.look(now ? VIEW[t.key] : "town");
    setState((s) => ({ ...s, on: { ...s.on, [t.key]: now }, last: now ? t.key : s.last === t.key ? null : s.last }));
  };
  const swap = (t) => {
    const sc = scene.current, now = !guard[t.guard];
    play("tap");
    if (now) sc.build(t.guard); else sc.unbuild(t.guard);
    sc.look(on[t.key] ? VIEW[t.key] : "town");
    setState((s) => ({ ...s, guard: { ...s.guard, [t.guard]: now }, last: s.on[t.key] ? t.key : s.last }));
  };
  const reset = () => { setState(START); setRun((n) => n + 1); };
  const t = TROUBLES.find((x) => x.key === last && on[x.key]) || TROUBLES.find((x) => on[x.key]);
  const safe = !t || guard[t.guard];

  return (
    <div className={`tn free${digital ? " digi" : ""}`}>
      <div className="tn-3d" ref={host} aria-hidden="true" />
      <Bar back={() => go("")} backText="Levels" digital={digital} onDigital={() => setDigital((d) => !d)}
        right={<button type="button" className="tn-pill" onClick={() => { scene.current?.look("town"); }}><Icon name="expand" size={15} /> <span>Whole town</span></button>} />
      <div className="tn-side" ref={side}>
        <section className="tn-panel" aria-label="Free play">
          <h1>Break it. Protect it.</h1>
          <p className={`tn-out ${t ? (safe ? "ok" : "bad") : ""}`} aria-live="polite">{t ? <><Icon name={safe ? "check" : "alert"} size={16} strokeWidth={3} /> <span>{safe ? t.ok : t.bad}</span></> : <span>Everything runs. Pick something to break, or take a protection away.</span>}</p>
          <ul>
            {TROUBLES.map((x) => (
              <li key={x.key}>
                <button type="button" className="tn-break" aria-pressed={!!on[x.key]} onClick={() => flip(x)}><Icon name={x.icon} size={16} /> {x.name}</button>
                <button type="button" className="tn-guard" aria-pressed={!!guard[x.guard]} aria-label={`Protection: ${GUARDS[x.guard]}`} onClick={() => swap(x)}><Icon name={guard[x.guard] ? "shield" : "plus"} size={15} /> {GUARDS[x.guard]}</button>
              </li>
            ))}
          </ul>
          <button type="button" className="tn-btn quiet small" onClick={reset}>Start again</button>
        </section>
      </div>
      {digital && <ControlTower scene={scene} upTo={9} left />}
      <Tags tag={tag} digital={digital} />
    </div>
  );
}
