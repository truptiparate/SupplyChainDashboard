import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import Art, { Colours, coloursOf } from "./art.jsx";
import ControlTower from "./ControlTower.jsx";
import { LESSONS, lessonById } from "./lessons.js";
import { advance, begin, stepIndex, STEPS } from "./lessonFlow.js";
import { HAPPENED } from "./sim.js";
import { WAITS } from "./events.js";
import { markLevelDone } from "./progress.js";
import { play } from "./sound.js";
import { Tags, useTown } from "./useTown.jsx";
import { Bar, Next } from "./ui.jsx";

/* One level: watch, guess, see, fix, name it. What is said lives in lessons.js, the steps in
   lessonFlow.js; this file joins them to the town. With `auto` the level plays itself (for a
   projector): it waits long enough to read, picks the right answers and moves on. */
const words = (t) => t.split(" ").length;

export default function Level({ lesson, auto = false, onDone, go, onOpenCase }) {
  const [s, send] = useReducer((state, a) => advance(state, a, lesson), null, () => advance(begin(), { type: "restart" }, lesson));
  const [run, setRun] = useState(0); // "Play again" makes a fresh town
  const [digital, setDigital] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chosen, setChosen] = useState(null); // auto: the answer that is about to be picked
  const head = useRef(null);
  const last = lesson.n === LESSONS.length;
  const game = lesson.way ? lesson : undefined; // a game about one case, or a level of the burger town
  const { host, scene, card, side, tag, waitFor } = useTown({ game, has: lesson.has, vault: last }, run);
  const at = stepIndex(s);

  // what the town does in each phase
  useEffect(() => {
    const sc = scene.current;
    if (!sc) return;
    waitFor.current = null;
    const wait = (key) => { waitFor.current = { test: HAPPENED[key] || (() => true), done: () => send({ type: "ready" }) }; };
    const beat = s.phase === "watch" ? lesson.watch[s.beat] : s.phase === "see" ? lesson.see.beats[s.beat] : null;
    switch (s.phase) {
      case "watch":
        sc.look(beat.focus);
        sc.setPace(beat.event === "canal" || beat.event === "hot" ? 2 : 1);
        if (beat.event) { sc.event(beat.event); wait(WAITS[beat.event]); }
        break;
      case "guess": sc.look(lesson.ask.focus || "town"); sc.setPace(0.08); break;
      case "see":
        sc.look((!s.ready && lesson.see.focus) || beat.focus);
        if (!s.ready) {
          sc.setPace(lesson.see.pace || 2.6);
          if (lesson.see.event) sc.event(lesson.see.event);
          wait(lesson.see.until);
        }
        break;
      case "again": sc.look(lesson.see.beats[0].focus); sc.setPace(1); break;
      case "fix": sc.look(lesson.fix.focus); sc.setPace(1); if (s.built) sc.build(lesson.fixes[s.built - 1]); break;
      case "fixing":
        // built here and not in the click: with reduced motion it stands at once, and the reset of
        // waitFor above would then wipe out what we are waiting for
        sc.look(lesson.fix.build || lesson.fix.focus);
        sc.build(lesson.fixes[lesson.fixes.length - 1], () => { sc.setPace(lesson.fix.pace || 2.6); wait(lesson.fix.until); });
        break;
      case "find": sc.look(lesson.find.focus); sc.setPace(1); sc.trail(); break;
      case "found": sc.found(); break;
      default: sc.look("town"); sc.setPace(1);
    }
  }, [s.phase, s.beat, s.built, run, lesson]); // eslint-disable-line react-hooks/exhaustive-deps

  // the town slows down again once it has happened
  useEffect(() => {
    if (!s.ready) return;
    if (s.phase === "see") { scene.current?.setPace(1); scene.current?.look(lesson.see.beats[s.beat].focus); }
    if (s.phase === "fixing") { scene.current?.setPace(1); scene.current?.celebrate(); }
  }, [s.ready, s.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // naming it: the level is done, and its new tool shows itself in the live view
  useEffect(() => {
    if (s.phase !== "name") return undefined;
    markLevelDone(lesson.id);
    if (!lesson.tool) return undefined;
    const id = setTimeout(() => setDigital(true), 900);
    return () => clearTimeout(id);
  }, [s.phase, lesson]);
  useEffect(() => { scene.current?.setDigital(digital); }, [digital, run, scene]);

  const answer = (id) => { play("tap"); send({ type: "answer", id }); };
  const fix = (id) => {
    if (s.tried.includes(id)) return;
    play("tap");
    if (s.phase === "fix" && !lesson.fixes.includes(id)) scene.current?.tryOut(id);
    send({ type: "fix", id });
  };
  const again = () => { setDigital(false); setRun((n) => n + 1); send({ type: "restart" }); };
  const next = useCallback(() => { play("tap"); send({ type: "next" }); }, []);

  // a new card: put the keyboard on its text, so Tab goes on from there
  useEffect(() => { if (!auto) head.current?.focus({ preventScroll: true }); }, [s.phase, s.beat, auto]);

  // plays itself
  useEffect(() => {
    if (!auto || paused || !s.ready) return undefined;
    const text = card.current?.querySelector("h2, .tn-say")?.textContent || "";
    let ms = 2000 + 420 * words(text), act = next, pick = null;
    if (s.phase === "guess") { ms += 3200; pick = lesson.ask.answer; act = () => answer(pick); }
    if (s.phase === "fix") { ms += 2200; pick = lesson.fixes[s.built]; act = () => fix(pick); }
    if (s.phase === "find") { ms += 3400; pick = lesson.find.answer; act = () => fix(pick); }
    if (s.phase === "name") { ms = 5000 + 330 * words(`${lesson.name.line} ${lesson.real.story} ${lesson.real.after}`); act = onDone; }
    const show = pick && setTimeout(() => setChosen(pick), ms - 1500);
    const id = setTimeout(() => { setChosen(null); act(); }, ms);
    return () => { clearTimeout(id); clearTimeout(show); setChosen(null); };
  }, [s, auto, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const spots = s.phase === "fix" ? lesson.fix.options.filter((o) => !s.tried.includes(o.id) && !(lesson.fixes.indexOf(o.id) >= 0 && lesson.fixes.indexOf(o.id) < s.built))
    : s.phase === "find" ? lesson.find.options.filter((o) => !s.tried.includes(o.id)) : [];
  const tools = lesson.n - (s.phase === "name" ? 0 : 1); // the newest tool this student has
  const steps = s.phase === "name" && last;

  return (
    <div className={`tn${digital ? " digi" : ""}${last ? " storm" : ""}`}>
      <div className="tn-3d" ref={host} aria-hidden="true" />
      <Bar back={() => (game ? onOpenCase(lesson.id) : go(""))} backText={game ? "The case" : "Levels"} digital={digital} onDigital={tools >= 2 ? () => setDigital((d) => !d) : null}
        right={auto && <button type="button" className="tn-pill" onClick={() => setPaused((p) => !p)}><Icon name={paused ? "play" : "pause"} size={15} /> <span>{paused ? "Go on" : "Pause"}</span></button>}>
        <ol className="tn-steps" aria-label={`Steps of the level ${lesson.title}`}>
          {STEPS.map((t, i) => <li key={t} className={i < at ? "done" : i === at ? "on" : ""} aria-current={i === at ? "step" : undefined}><i>{i < at ? <Icon name="check" size={11} strokeWidth={4} /> : i + 1}</i><span>{t}</span></li>)}
        </ol>
      </Bar>

      {digital && <div className="tn-side" ref={side}><ControlTower scene={scene} upTo={tools} isNew={s.phase === "name" ? lesson.id : null} /></div>}

      <section className={`tn-card ${s.phase}`} ref={card} aria-live="polite">
        <Colours.Provider value={coloursOf(game)}><Card {...{ s, lesson, game, answer, next, again, go, onOpenCase, head, auto, chosen, onDone, last: steps }} /></Colours.Provider>
      </section>

      <Tags game={game} tag={tag} digital={digital}>
        {spots.map((o) => (
          <button key={o.id} ref={tag(o.spot)} type="button" className={`tn-spot${chosen === o.id ? " chosen" : ""}`} onClick={() => fix(o.id)}>
            <span className="tn-plus"><Icon name={s.phase === "find" ? "search" : "plus"} size={22} strokeWidth={3} /></span>
            <span className="tn-spot-t">{o.text}</span>
          </button>
        ))}
      </Tags>
    </div>
  );
}

function Card({ s, lesson, game, answer, next, again, go, onOpenCase, head, auto, chosen, onDone, last }) {
  const line = (text) => <div className="tn-line"><p className="tn-say" ref={head} tabIndex={-1}>{text}</p><Next onClick={next} ready={s.ready} /></div>;
  const { ask, see, fix, find, name, real, tool } = lesson;
  switch (s.phase) {
    case "watch":
      return (
        <>
          {s.beat === 0 && <p className="tn-kicker">{game ? lesson.title : `Level ${lesson.n}: ${lesson.title}`}</p>}
          {line(lesson.watch[s.beat].text)}
        </>
      );
    case "guess":
    case "again":
      return (
        <div className="tn-ask">
          <h2 ref={head} tabIndex={-1}>{(s.phase === "again" && ask.again) || ask.text}</h2>
          <div className="tn-opts">
            {ask.options.map((o) => (
              <button key={o.id} type="button" className={`tn-opt${s.phase === "again" && s.pick === o.id ? " miss" : ""}${chosen === o.id ? " chosen" : ""}`} onClick={() => answer(o.id)}>
                <Art name={o.art} />
                <span>{o.text}</span>
              </button>
            ))}
          </div>
          <p className="tn-hint">{s.phase === "again" ? (s.pick ? "Look at the town again, then pick another one." : "You have seen it now. Pick again.") : "Just guess. You will see what happens."}</p>
        </div>
      );
    case "see": {
      const b = see.beats[s.beat];
      return line(!s.ready ? see.waiting : b.text || (s.first === ask.answer ? b.right : b.other));
    }
    case "fix": {
      const missed = s.pick && fix.seen[s.pick] && lesson.fixes[s.built - 1] !== s.pick;
      return (
        <div className="tn-ask">
          <h2 ref={head} tabIndex={-1}>{fix.text}</h2>
          <p className="tn-hint strong">{missed ? fix.seen[s.pick] : s.built ? fix.then : "Tap a yellow spot in the town."}</p>
        </div>
      );
    }
    case "fixing": return line(s.ready ? fix.done : fix.working);
    case "find":
      return (
        <div className="tn-ask">
          <h2 ref={head} tabIndex={-1}>{find.text}</h2>
          <p className="tn-hint strong">{s.pick ? find.seen[s.pick] : find.hint}</p>
        </div>
      );
    case "found": return line(find.done);
    default: {
      const after = !game && lessonById(LESSONS[lesson.n]?.id);
      return (
        <div className="tn-name">
          <div className="tn-term">
            <p>You just learned</p>
            <h2 ref={head} tabIndex={-1}>{name.term}</h2>
            <p className="tn-def">{name.line}</p>
            {tool && <p className="tn-tool"><Icon name={tool.icon} size={19} /> <span><b>New in the live view: {tool.name}.</b> {tool.text}</span></p>}
          </div>
          <div className="tn-real">
            <h3>{real.head || "This really happened"}: {real.who}</h3>
            <p>{real.story} {real.after}</p>
            <div className="tn-row">
              {auto ? <Next onClick={onDone}>{after ? "Next level" : "Finish"}</Next> : game ? (
                <>
                  <button type="button" className="tn-btn" onClick={() => onOpenCase(lesson.id)}>The real story <Icon name="arrowRight" size={16} strokeWidth={2.6} /></button>
                  <button type="button" className="tn-btn quiet" onClick={again}>Play again</button>
                  <button type="button" className="tn-btn quiet tn-again" onClick={() => go("")}>Chain Town</button>
                </>
              ) : (
                <>
                  <button type="button" className="tn-btn" onClick={() => go(after ? after.id : "free")}>{after ? "Next level" : "Now play freely"} <Icon name="arrowRight" size={16} strokeWidth={2.6} /></button>
                  <button type="button" className="tn-btn quiet" onClick={() => onOpenCase(real.caseId)}>Read the real story</button>
                  <button type="button" className="tn-btn quiet tn-again" onClick={again}>Play again</button>
                </>
              )}
            </div>
            {last && <p className="tn-finish">That was the last level. You know how a supply chain works, and how to protect it.</p>}
          </div>
        </div>
      );
    }
  }
}
