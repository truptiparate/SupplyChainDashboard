import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { caseById } from "../data/model.js";
import { STAGE_STYLE, buildDeck, shortName } from "../game/deck.js";
import { BOARD, MASCOTS, MAX_ROUNDS, newGame, reduce, spaceCell, standings } from "../game/engine.js";

/* Chain Reaction, at #/play: a board game built from the case library.
   Rules and state live in src/game/engine.js (pure reducer); questions and cards come from
   src/game/deck.js (derived from the case data). This file is only the screens:
   setup → board (+ card dialog) → debrief. The game is kept in sessionStorage, so a refresh
   or opening a case from the debrief and pressing Back picks it up again. */

const SAVE_KEY = "fibGame";
const P_COLORS = ["var(--signal)", "var(--accent-2)", "var(--strain)", "var(--info-ink)"];
const MASCOT_NAMES = { ship: "Ship", truck: "Truck", plane: "Plane", factory: "Factory" };
const STEP_MS = 170;

const loadSaved = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
    return s && s.game && s.game.v === 1 ? s : null;
  } catch { return null; }
};
const saveGame = (s) => {
  try { s ? sessionStorage.setItem(SAVE_KEY, JSON.stringify(s)) : sessionStorage.removeItem(SAVE_KEY); } catch { /* storage off: the game just won't survive a refresh */ }
};
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function GameView({ filtered, all, filtersOn, caseHref, homeHref }) {
  const [session, setSession] = useState(loadSaved); // { game, setup }
  const [screen, setScreen] = useState(() => (loadSaved()?.game ? "play" : "setup"));
  useEffect(() => { saveGame(session); }, [session]);

  const start = (setup) => {
    const deck = buildDeck(setup.source === "filtered" && filtersOn ? filtered : all, all);
    setSession({ game: newGame(setup.players, deck), setup });
    setScreen("play");
  };
  const dispatch = (action) => setSession((s) => ({ ...s, game: reduce(s.game, action) }));

  return (
    <div className="gm">
      {screen === "setup" || !session ? (
        <Setup
          initial={session?.setup}
          filtered={filtered}
          all={all}
          filtersOn={filtersOn}
          resumable={session?.game && session.game.phase !== "over"}
          onResume={() => setScreen("play")}
          onStart={start}
        />
      ) : session.game.phase === "over" ? (
        <Debrief game={session.game} caseHref={caseHref} homeHref={homeHref}
          onAgain={() => start(session.setup)} onSetup={() => setScreen("setup")} />
      ) : (
        <Play key={session.game.id} game={session.game} dispatch={dispatch} onQuit={() => setScreen("setup")} />
      )}
      <style>{GAME_CSS}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

function Token({ i, p, size = 15, className = "" }) {
  return (
    <span className={`gm-tok ${className}`} style={{ "--pc": P_COLORS[i] }} title={p.name}>
      <Icon name={p.mascot} size={size} strokeWidth={2.2} />
    </span>
  );
}

function StageChip({ s, children }) {
  const st = STAGE_STYLE[s];
  return (
    <span className="gm-stage" style={{ "--st": st.hex }}>
      <Icon name={st.icon} size={14} /> {children || st.name}
    </span>
  );
}

function Chain({ p, small = false }) {
  return (
    <ol className={`gm-chain${small ? " sm" : ""}`}>
      {STAGE_STYLE.map((s, k) => (
        <li key={s.name} className={p.links[k] ? "on" : ""} style={{ "--st": s.hex }}
          aria-label={`${s.name}: ${p.links[k] ? "linked" : "empty"}${p.shields[k] ? ", shielded" : ""}`}>
          <Icon name={s.icon} size={small ? 13 : 17} />
          {!small && <span>{s.name}</span>}
          {p.shields[k] && <span className="gm-sh" aria-hidden="true"><Icon name="shield" size={small ? 11 : 15} strokeWidth={2.4} /></span>}
        </li>
      ))}
    </ol>
  );
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die({ face, rolling }) {
  return (
    <span className={`gm-die${rolling ? " rolling" : ""}`} role="img" aria-label={face ? `Die shows ${face}` : "Die"}>
      {Array.from({ length: 9 }, (_, k) => <i key={k} className={face && PIPS[face].includes(k) ? "on" : ""} />)}
    </span>
  );
}

/* ------------------------------------------------------------------ setup */

function Setup({ initial, filtered, all, filtersOn, resumable, onResume, onStart }) {
  const [players, setPlayers] = useState(initial?.players || [
    { name: "Team 1", mascot: "ship" },
    { name: "Team 2", mascot: "truck" },
  ]);
  const [source, setSource] = useState(filtersOn ? "filtered" : "all");
  const src = source === "filtered" && filtersOn ? filtered : all;
  const deck = useMemo(() => buildDeck(src, all), [src, all]);

  const setCount = (n) => setPlayers((ps) => Array.from({ length: n }, (_, i) => ps[i] || {
    name: `Team ${i + 1}`,
    mascot: MASCOTS.find((m) => !ps.slice(0, i).some((p) => p.mascot === m)) || MASCOTS[i % 4],
  }));
  const edit = (i, patch) => setPlayers((ps) => ps.map((p, j) => {
    if (j === i) return { ...p, ...patch };
    // picking a mascot someone else has swaps the two
    if (patch.mascot && p.mascot === patch.mascot) return { ...p, mascot: ps[i].mascot };
    return p;
  }));

  return (
    <div className="gm-setup">
      {resumable && (
        <div className="gm-resume" role="status">
          <span>A game is in progress.</span>
          <button type="button" className="gm-btn primary" onClick={onResume}><Icon name="play" size={12} /> Resume it</button>
        </div>
      )}
      <section className="gm-hero hud">
        <p className="kicker">A board game from the case library</p>
        <h1>Chain Reaction</h1>
        <p className="gm-goal">Build a supply chain of 4 links, <b>Source → Make → Move → Sell</b>, before a disaster breaks it.</p>
        <Chain p={{ links: [true, true, false, false], shields: [false, true, false, false] }} />
      </section>

      <section className="gm-rules" aria-label="How to play">
        <div className="gm-rule">
          <span className="gm-rule-ic case"><Icon name="speech" size={20} /></span>
          <div><b>Case spaces</b><p>A real company's dilemma. Pick the move that scored best and win that stage's link. Miss it, and the next player can steal it.</p></div>
        </div>
        <div className="gm-rule">
          <span className="gm-rule-ic shock"><Icon name="zap" size={20} /></span>
          <div><b>Shock</b><p>A real disaster breaks that link for <i>everyone</i>. Answer one question to save yours, or let a shield take the hit.</p></div>
        </div>
        <div className="gm-rule">
          <span className="gm-rule-ic boost"><Icon name="bulb" size={20} /></span>
          <div><b>Boost &amp; HQ</b><p>A real improvement gives you a link (or a shield). Landing on HQ shields one link. Most links after {MAX_ROUNDS} rounds wins.</p></div>
        </div>
      </section>

      <section className="gm-panel">
        <div className="gm-row-h">
          <h2>Players</h2>
          <div className="gm-seg" role="radiogroup" aria-label="Number of players">
            {[2, 3, 4].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={players.length === n} onClick={() => setCount(n)}>{n}</button>
            ))}
          </div>
        </div>
        {players.map((p, i) => (
          <div className="gm-player" key={i}>
            <Token i={i} p={p} size={17} />
            <input value={p.name} maxLength={18} aria-label={`Player ${i + 1} name`}
              onChange={(e) => edit(i, { name: e.target.value })} onBlur={(e) => !e.target.value.trim() && edit(i, { name: `Team ${i + 1}` })} />
            <div className="gm-mascots" role="radiogroup" aria-label={`Player ${i + 1} piece`}>
              {MASCOTS.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={p.mascot === m} aria-label={MASCOT_NAMES[m]}
                  title={MASCOT_NAMES[m]} onClick={() => edit(i, { mascot: m })}>
                  <Icon name={m} size={17} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="gm-panel">
        <h2>Cases on the board</h2>
        <div className="gm-sources" role="radiogroup" aria-label="Which cases">
          <button type="button" role="radio" aria-checked={source === "filtered" && filtersOn} disabled={!filtersOn} onClick={() => setSource("filtered")}>
            <b>Your current filters</b>
            <span>{filtersOn ? `${filtered.length} case${filtered.length === 1 ? "" : "s"}` : "No filters set: pick an industry or difficulty first"}</span>
          </button>
          <button type="button" role="radio" aria-checked={source === "all" || !filtersOn} onClick={() => setSource("all")}>
            <b>Whole library</b>
            <span>{all.length} cases</span>
          </button>
        </div>
        {deck.topped > 0 && deck.playable && (
          <p className="gm-note-s">{deck.topped} more case{deck.topped === 1 ? " is" : "s are"} added from the library so every stage has questions and the shock and boost piles aren't empty.</p>
        )}
      </section>

      {deck.playable ? (
        <button type="button" className="gm-btn primary big" onClick={() => onStart({ players: players.map((p, i) => ({ ...p, name: p.name.trim() || `Team ${i + 1}` })), source })}>
          <Icon name="play" size={14} /> Start the game
        </button>
      ) : (
        <p className="gm-note-s" role="alert">There are not enough scored decisions in the library to play yet.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ board */

function spaceLabel(sp) {
  if (sp.kind === "case") return STAGE_STYLE[sp.stage].name;
  return { hq: "HQ", shock: "Shock", boost: "Boost" }[sp.kind];
}
function spaceIcon(sp) {
  if (sp.kind === "case") return STAGE_STYLE[sp.stage].icon;
  return { hq: "compass", shock: "zap", boost: "bulb" }[sp.kind];
}
const caseTitle = (id) => (id && caseById(id) ? shortName(caseById(id)) : "a plan B");

function feedLine(l, names) {
  const t = caseTitle(l.caseId), who = names[l.who];
  switch (l.kind) {
    case "question": return l.ok ? `✓ ${who} solved ${t}` : `✗ ${who} missed ${t}`;
    case "steal": return l.ok ? `⚡ ${who} stole ${t}` : `✗ ${who} missed the steal`;
    case "rescue": return l.ok ? `🛡 ${who} saved a link` : `✗ ${who} lost a link`;
    case "shock": return `⚠ Shock: ${t}`;
    default: return `↑ Boost: ${t}`;
  }
}

function Play({ game, dispatch, onQuit }) {
  const names = game.players.map((p) => p.name);
  const reduced = useMemo(reducedMotion, []);
  // displayed positions trail the real ones while a token hops
  const [disp, setDisp] = useState(() => game.players.map((p) => p.pos));
  const [anim, setAnim] = useState(null); // "dice" | "hop" | null
  const [face, setFace] = useState(game.die);
  const seen = useRef(game.move?.n ?? 0);
  const rollRef = useRef(null);
  const cardRef = useRef(null);

  const mv = game.move;
  useEffect(() => {
    if (!mv || mv.n === seen.current || reduced) {
      if (mv) seen.current = mv.n;
      setAnim(null);
      setFace(game.die);
      setDisp(game.players.map((p) => p.pos));
      return;
    }
    seen.current = mv.n;
    const timers = [];
    setAnim("dice");
    const spin = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    timers.push(setTimeout(() => {
      clearInterval(spin);
      setFace(mv.die);
      setAnim("hop");
      for (let k = 1; k <= mv.die; k++) {
        timers.push(setTimeout(() => setDisp((d) => d.map((x, i) => (i === mv.who ? (mv.from + k) % BOARD.length : x))), k * STEP_MS));
      }
      timers.push(setTimeout(() => { setAnim(null); setDisp(game.players.map((p) => p.pos)); }, mv.die * STEP_MS + 260));
    }, 520));
    return () => {
      clearInterval(spin);
      timers.forEach(clearTimeout);
      // interrupted (e.g. leaving the screen): land everyone where they really are
      setAnim(null);
      setDisp(game.players.map((p) => p.pos));
    };
  }, [mv?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const card = game.card;
  const cardOpen = !anim && !!card && ["question", "reveal", "event", "rescue"].includes(game.phase);
  const canRoll = game.phase === "roll" && !anim;
  const roll = () => canRoll && dispatch({ type: "roll" });
  const answerable = cardOpen && ((game.phase === "question") || (game.phase === "rescue" && card.rescue?.ok == null));
  const resolved = cardOpen && !answerable && !(game.phase === "rescue" && card.rescue?.ok == null);

  // focus: the Roll button between turns, the first live button of each card step
  const stepKey = cardOpen ? `${game.phase}:${card.answering ?? ""}:${card.rescue?.who ?? ""}:${card.rescue?.ok ?? ""}:${card.result ? 1 : 0}` : "";
  useEffect(() => {
    if (cardOpen) cardRef.current?.querySelector("button:not([disabled])")?.focus();
    else if (canRoll) rollRef.current?.focus({ preventScroll: true });
  }, [stepKey, canRoll]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input,textarea,select")) return;
      if (cardOpen) {
        if (answerable && /^[1-3]$/.test(e.key)) { e.preventDefault(); dispatch({ type: "answer", pick: +e.key - 1 }); }
        else if (e.key === "Escape" && resolved) { e.preventDefault(); dispatch({ type: "next" }); }
        else if (e.key === "Tab" && cardRef.current) {
          const f = [...cardRef.current.querySelectorAll("button:not([disabled]),a[href]")];
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          else if (!cardRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        }
      } else if (canRoll && (e.key === " " || e.key === "Enter") && !e.target.closest?.("button,a")) {
        e.preventDefault();
        roll();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const cur = game.players[game.turn];
  const feed = game.log.slice(-5).reverse();
  return (
    <div className="gm-play">
      <header className="gm-head">
        <div>
          <p className="kicker">Chain Reaction</p>
          <h1>Round {game.round} <span>of {MAX_ROUNDS}</span></h1>
        </div>
        <button type="button" className="gm-btn" onClick={onQuit}>Pause &amp; settings</button>
      </header>

      <div className="gm-layout">
        <div className="gm-board" aria-label="Game board">
          {BOARD.map((sp, i) => {
            const [r, c] = spaceCell(i);
            const here = game.players.map((p, j) => (disp[j] === i ? j : -1)).filter((j) => j >= 0);
            return (
              <div key={i} className={`gm-sp k-${sp.kind}${here.includes(game.turn) ? " cur" : ""}`}
                style={{ gridRow: r, gridColumn: c, "--st": sp.kind === "case" ? STAGE_STYLE[sp.stage].hex : undefined }}
                aria-label={`Space ${i + 1}: ${spaceLabel(sp)}${here.length ? `, ${here.map((j) => names[j]).join(", ")}` : ""}`}>
                <Icon name={spaceIcon(sp)} size={20} />
                <span className="gm-sp-l">{spaceLabel(sp)}</span>
                {here.map((j) => <Token key={`${j}-${i}`} i={j} p={game.players[j]} size={12} className={`at${j}`} />)}
              </div>
            );
          })}
          <div className="gm-centre">
            <p className="gm-turn"><Token i={game.turn} p={cur} size={14} /> <span><b>{cur.name}</b>&rsquo;s turn</span></p>
            <Die face={face} rolling={anim === "dice"} />
            <button ref={rollRef} type="button" className="gm-btn primary roll" disabled={!canRoll} onClick={roll}>
              {anim ? "Moving…" : "Roll the die"}
            </button>
            <p className="gm-note" aria-live="polite">{!anim && game.note}</p>
            <p className="gm-goal-s">First to link <b>Source → Make → Move → Sell</b> wins</p>
          </div>
        </div>

        <aside className="gm-side" aria-label="Players">
          {game.players.map((p, i) => {
            const n = p.links.filter(Boolean).length;
            return (
              <div key={i} className={`gm-pl${i === game.turn ? " on" : ""}`} style={{ "--pc": P_COLORS[i] }}>
                <div className="gm-pl-h">
                  <Token i={i} p={p} size={14} />
                  <b>{p.name}</b>
                  <span className="gm-pl-n">{n}/4</span>
                  {i === game.turn && <span className="gm-badge">Turn</span>}
                </div>
                <Chain p={p} />
              </div>
            );
          })}
          {feed.length > 0 && (
            <div className="gm-feed">
              <p className="kicker">Latest</p>
              <ul>{feed.map((l, k) => <li key={game.log.length - k}>{feedLine(l, names)}</li>)}</ul>
            </div>
          )}
        </aside>
      </div>

      {cardOpen && (
        <div className="gm-veil">
          <div ref={cardRef} className={`gm-card k-${card.kind}`} role="dialog" aria-modal="true" aria-labelledby="gm-card-title"
            style={{ "--st": STAGE_STYLE[card.kind === "question" ? card.stage : card.ev.stage].hex }}>
            {card.kind === "question"
              ? <QuestionCard game={game} card={card} names={names} dispatch={dispatch} />
              : <EventCard game={game} card={card} names={names} dispatch={dispatch} />}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ cards */

function Options({ q, tried = [], pick = null, revealed, onPick }) {
  return (
    <div className="gm-opts">
      {q.options.map((o, i) => {
        const wrong = tried.includes(i) || (revealed && pick === i && i !== q.best);
        const cls = revealed && i === q.best ? "best" : wrong ? "wrong" : "";
        return (
          <button key={o.no} type="button" className={`gm-opt ${cls}`} disabled={revealed || tried.includes(i)} onClick={() => onPick(i)}>
            <kbd aria-hidden="true">{i + 1}</kbd>
            <span className="gm-opt-t">{o.text}</span>
            {wrong && <span className="gm-mark" aria-label="wrong">✗</span>}
            {revealed && <span className="gm-sc" title="Overall score out of 5">{o.score.toFixed(1)}</span>}
          </button>
        );
      })}
    </div>
  );
}

function QuestionCard({ game, card, names, dispatch }) {
  const { q } = card;
  const stage = STAGE_STYLE[card.stage].name;
  const revealed = !!card.result;
  const best = q.options[q.best];
  let result = null;
  if (card.result) {
    const who = names[card.result.who];
    result = !card.result.ok
      ? <>Nobody got it this time. The best move scored <b>{best.score.toFixed(1)}</b> out of 5.</>
      : card.result.got === "link" ? <><b>{who}</b> wins the {stage} link!</>
      : card.result.got === "shield" ? <><b>{who}</b> already had it, so the {stage} link gets a shield.</>
      : <><b>{who}</b> is right! Their {stage} link is already shielded.</>;
  }
  return (
    <>
      <div className="gm-card-top">
        <StageChip s={card.stage}>Win the {stage} link</StageChip>
        <span className="kicker">Dilemma · {q.industry}</span>
      </div>
      <h2 id="gm-card-title">{q.title}</h2>
      {q.text && <p className="gm-story">{q.text}</p>}
      {!revealed && (
        card.steal
          ? <p className="gm-ask steal"><b>{names[card.owner]}</b> missed! <b>{names[card.answering]}</b>, steal it: pick from the moves left.</p>
          : <p className="gm-ask"><b>{names[card.answering]}</b>, which move scored best?</p>
      )}
      <Options q={q} tried={card.tried} pick={null} revealed={revealed} onPick={(i) => dispatch({ type: "answer", pick: i })} />
      {revealed && (
        <div className={`gm-result ${card.result.ok ? "ok" : "no"}`} role="status">
          <p>{result}</p>
          {best.action && <p className="gm-did"><span className="kicker">The best move in practice</span> {best.action}</p>}
        </div>
      )}
      {revealed && <button type="button" className="gm-btn primary" onClick={() => dispatch({ type: "next" })}>{game.winners ? "See who won →" : "Continue"}</button>}
    </>
  );
}

const OUTCOME = {
  safe: (s) => `no ${s} link, so it's safe`,
  shielded: () => "the shield took the hit",
  hit: () => "link at risk!",
  saved: () => "saved the link ✓",
  lost: (s) => `the ${s} link broke ✗`,
  link: (s) => `wins the ${s} link!`,
  shield: (s) => `already had it, so the ${s} link gets a shield`,
  full: (s) => `already has a shielded ${s} link`,
};

function EventCard({ game, card, names, dispatch }) {
  const { ev } = card;
  const stage = STAGE_STYLE[ev.stage].name;
  const shock = card.kind === "shock";
  const r = card.rescue;
  const waiting = r && r.ok == null;
  const nextWho = shock && card.rescues.length ? card.rescues[0] : null;
  return (
    <>
      <div className="gm-flash" aria-hidden="true"><Icon name={shock ? "zap" : "bulb"} size={26} /> {shock ? "Shock!" : "Boost!"}</div>
      <div className="gm-card-top">
        <StageChip s={ev.stage}>{shock ? `Hits every ${stage} link` : `Builds the ${stage} link`}</StageChip>
        {ev.industry && <span className="kicker">{shock ? "Disruption" : "Improvement"} · {ev.industry}</span>}
      </div>
      <h2 id="gm-card-title">{ev.title}</h2>
      {ev.headline && <p className="gm-big"><b>{ev.headline.v}</b> {ev.headline.l}</p>}
      {ev.text && <p className="gm-story">{ev.text}</p>}
      <ul className="gm-outs">
        {card.outcomes.map((o) => (
          <li key={o.who} className={`o-${o.what}`}>
            <Token i={o.who} p={game.players[o.who]} size={12} /> <span><b>{names[o.who]}</b>: {OUTCOME[o.what](stage)}</span>
          </li>
        ))}
      </ul>
      {r && (
        <div className="gm-rescue">
          <p className="gm-ask"><b>Save it, {names[r.who]}!</b>{" "}
            {r.own ? `Pick the response to ${ev.title} that scored best and your link holds.` : `Answer this ${stage} dilemma to keep your link.`}</p>
          {!r.own && <p className="gm-story"><b>{r.q.title}.</b> {r.q.text}</p>}
          <Options q={r.q} pick={r.pick} revealed={r.ok != null} onPick={(i) => dispatch({ type: "answer", pick: i })} />
          {r.ok != null && <p className={`gm-result ${r.ok ? "ok" : "no"}`} role="status">{r.ok ? "Saved! The link holds." : `Broken! ${names[r.who]} loses the ${stage} link.`}</p>}
        </div>
      )}
      {!waiting && (
        <button type="button" className="gm-btn primary" onClick={() => dispatch({ type: "next" })}>
          {nextWho != null ? `Save it: ${names[nextWho]} →` : game.winners ? "See who won →" : "Continue"}
        </button>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ debrief */

const KIND_LABEL = { question: "Dilemma", steal: "Dilemma", rescue: "Save it", shock: "Shock", boost: "Boost" };

function Debrief({ game, caseHref, homeHref, onAgain, onSetup }) {
  const names = game.players.map((p) => p.name);
  const w = game.winners || [];
  const ranked = standings(game);
  const title = game.endReason === "chain"
    ? `${w.map((i) => names[i]).join(" & ")} built the full chain!`
    : w.length > 1 ? `Time's up! It's a tie: ${w.map((i) => names[i]).join(" & ")}`
    : `Time's up! ${names[w[0]]} wins with ${ranked[0].links} link${ranked[0].links === 1 ? "" : "s"}`;
  const stories = [];
  const byId = new Map();
  game.log.forEach((l) => {
    if (!l.caseId) return;
    if (!byId.has(l.caseId)) { const s = { id: l.caseId, kinds: new Set(), ok: 0, no: 0 }; byId.set(l.caseId, s); stories.push(s); }
    const s = byId.get(l.caseId);
    s.kinds.add(KIND_LABEL[l.kind]);
    if (l.kind !== "shock" && l.kind !== "boost") l.ok ? s.ok++ : s.no++;
  });
  return (
    <div className="gm-over">
      <section className="gm-hero hud win">
        <span className="gm-trophy"><Icon name="award" size={38} /></span>
        <h1>{title}</h1>
        <ol className="gm-ranks">
          {ranked.map((p, k) => (
            <li key={p.i} style={{ "--pc": P_COLORS[p.i] }}>
              <span className="gm-rank">{k + 1}</span>
              <Token i={p.i} p={p} size={14} />
              <b>{p.name}</b>
              <Chain p={game.players[p.i]} small />
              <span className="gm-pl-n">{p.right} right</span>
            </li>
          ))}
        </ol>
        <div className="gm-actions">
          <button type="button" className="gm-btn primary" onClick={onAgain}><Icon name="play" size={12} /> Play again</button>
          <button type="button" className="gm-btn" onClick={onSetup}>Change players or cases</button>
          <a className="gm-btn" href={homeHref}>Back to the dashboard</a>
        </div>
      </section>
      <section className="gm-panel">
        <h2>Stories you lived through</h2>
        <p className="gm-note-s">Every case from this game. Open one to read what really happened, then come back here with Back.</p>
        <ul className="gm-stories">
          {stories.map((s) => {
            const c = caseById(s.id);
            return (
              <li key={s.id}>
                <a href={caseHref(s.id)}>
                  <span className="gm-sid">{s.id}</span>
                  <span className="gm-st">{c ? shortName(c) : s.id}</span>
                  <span className="gm-tags">{[...s.kinds].map((k) => <span key={k} className={`gm-tag t-${k.replace(/\s/g, "")}`}>{k}</span>)}</span>
                  <span className="gm-score">{s.ok + s.no > 0 ? `${s.ok} ✓ · ${s.no} ✗` : ""}</span>
                  <Icon name="arrowRight" size={15} />
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ styles */

const GAME_CSS = `
.gm{color:var(--ink);}
.gm h1,.gm h2{font-family:var(--font-display);margin:0;}
.gm-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font:inherit;font-size:14px;font-weight:700;color:var(--ink);background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:var(--r-pill);padding:9px 18px;cursor:pointer;text-decoration:none;transition:border-color var(--t-fast),box-shadow var(--t-fast),transform var(--t-fast);}
.gm-btn:hover:not(:disabled){border-color:var(--signal);box-shadow:0 0 18px -6px var(--glow);}
.gm-btn.primary{background:var(--signal);border-color:var(--signal);color:var(--navy);}
.gm-btn.primary svg{fill:currentColor;}
.gm-btn.primary:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 0 24px -4px var(--glow);}
.gm-btn:disabled{opacity:.45;cursor:default;}
.gm-btn.big{font-size:17px;padding:14px 30px;align-self:center;}
.gm-tok{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--pc);color:var(--navy);border:2px solid var(--surface);box-shadow:0 2px 8px rgba(0,0,0,.35);flex-shrink:0;}
.gm-stage{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--st);background:color-mix(in srgb,var(--st) 16%,transparent);color:var(--ink);border-radius:var(--r-pill);padding:3px 11px 3px 8px;font-size:12.5px;font-weight:700;}
.gm-stage svg{color:var(--st);}

/* chain of 4 links */
.gm-chain{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;list-style:none;margin:0;padding:0;}
.gm-chain li{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px 6px;border:1.5px dashed var(--hairline-strong);border-radius:var(--r-sm);color:var(--faint);font-size:11px;font-weight:700;min-width:0;}
.gm-chain li.on{border-style:solid;border-color:var(--st);background:color-mix(in srgb,var(--st) 18%,transparent);color:var(--ink);animation:gm-pop .45s var(--ease);}
.gm-chain li.on svg{color:var(--st);}
.gm-chain li.on+li.on::before{content:"";position:absolute;left:-10px;top:50%;width:10px;height:3px;margin-top:-1.5px;border-radius:2px;background:var(--ink);}
.gm-chain .gm-sh{position:absolute;top:-8px;right:-7px;display:flex;color:var(--signal);background:var(--surface);border-radius:50%;padding:2px;}
.gm-chain.sm{gap:5px;width:132px;}
.gm-chain.sm li{padding:4px 0;}
.gm-chain.sm li.on+li.on::before{left:-6px;width:6px;height:2px;}
.gm-chain.sm .gm-sh{top:-6px;right:-5px;padding:1px;}
@keyframes gm-pop{0%{transform:scale(.7);}60%{transform:scale(1.12);}100%{transform:scale(1);}}

/* setup + debrief */
.gm-setup,.gm-over{max-width:900px;margin:0 auto;padding:28px 24px 64px;display:flex;flex-direction:column;gap:18px;}
.gm-hero{background:radial-gradient(80% 120% at 0 0,var(--signal-tint),transparent 60%),var(--surface);border:1px solid var(--hairline-strong);border-radius:var(--r-lg);padding:26px 28px;display:flex;flex-direction:column;gap:10px;box-shadow:var(--shadow-chunky);}
.gm-hero h1{font-size:clamp(32px,5vw,52px);letter-spacing:-0.01em;line-height:1.05;}
.gm-goal{font-size:17px;line-height:1.5;margin:0 0 6px;max-width:620px;}
.gm-hero .gm-chain{max-width:420px;}
.gm-rules{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;}
.gm-rule{display:flex;gap:12px;background:var(--surface);border:1px solid var(--hairline);border-radius:var(--r-md);padding:14px;}
.gm-rule b{font-family:var(--font-display);font-size:15px;}
.gm-rule p{margin:4px 0 0;font-size:13.5px;line-height:1.5;color:var(--muted);}
.gm-rule-ic{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.gm-rule-ic.case{background:var(--signal-tint);color:var(--signal-ink);}
.gm-rule-ic.shock{background:var(--disruption-tint);color:var(--disruption-ink);}
.gm-rule-ic.boost{background:var(--improvement-tint);color:var(--improvement-ink);}
.gm-panel{background:var(--surface);border:1px solid var(--hairline-strong);border-radius:var(--r-lg);padding:18px 20px;display:flex;flex-direction:column;gap:12px;}
.gm-panel h2{font-size:18px;}
.gm-row-h{display:flex;align-items:center;justify-content:space-between;gap:12px;}
.gm-seg{display:flex;gap:3px;background:var(--surface-2);border:1px solid var(--hairline-strong);border-radius:var(--r-pill);padding:3px;}
.gm-seg button{font:inherit;font-size:14px;font-weight:700;color:var(--ink);background:none;border:0;border-radius:var(--r-pill);padding:5px 16px;cursor:pointer;}
.gm-seg button[aria-checked="true"]{background:var(--signal);color:var(--navy);}
.gm-player{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
.gm-player input{flex:1;min-width:140px;font:inherit;font-size:15px;color:var(--ink);background:var(--surface-2);border:1.5px solid var(--hairline-strong);border-radius:var(--r-md);padding:8px 12px;}
.gm-player input:focus{outline:none;border-color:var(--signal);}
.gm-mascots{display:flex;gap:4px;}
.gm-mascots button{width:38px;height:38px;display:flex;align-items:center;justify-content:center;color:var(--muted);background:var(--surface-2);border:1.5px solid var(--hairline-strong);border-radius:var(--r-sm);cursor:pointer;}
.gm-mascots button[aria-checked="true"]{color:var(--navy);background:var(--signal);border-color:var(--signal);}
.gm-sources{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.gm-sources button{font:inherit;text-align:left;display:flex;flex-direction:column;gap:3px;color:var(--ink);background:var(--surface-2);border:1.5px solid var(--hairline-strong);border-radius:var(--r-md);padding:12px 14px;cursor:pointer;}
.gm-sources button span{font-size:13px;color:var(--muted);}
.gm-sources button[aria-checked="true"]{border-color:var(--signal);box-shadow:0 0 0 1px var(--signal),0 0 18px -8px var(--glow);}
.gm-sources button:disabled{opacity:.55;cursor:default;}
.gm-note-s{margin:0;font-size:13px;color:var(--muted);line-height:1.5;}
.gm-resume{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--signal-tint);border:1px solid var(--signal);border-radius:var(--r-md);padding:10px 14px;font-weight:700;}

/* play */
.gm-play{max-width:1240px;margin:0 auto;padding:18px 24px 40px;}
.gm-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:14px;}
.gm-head h1{font-size:24px;}
.gm-head h1 span{font-size:15px;color:var(--muted);font-weight:500;}
.gm-layout{display:flex;gap:22px;align-items:flex-start;justify-content:center;}
.gm-board{flex:0 1 auto;width:min(100%,calc(100vh - 190px),720px);min-width:300px;aspect-ratio:1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr));gap:6px;}
.gm-sp{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:var(--r-sm);background:var(--surface);border:1.5px solid var(--hairline-strong);color:var(--ink);transition:box-shadow var(--t-med);}
.gm-sp.k-case{background:color-mix(in srgb,var(--st) 13%,var(--surface));border-color:color-mix(in srgb,var(--st) 60%,transparent);}
.gm-sp.k-case>svg{color:var(--st);}
.gm-sp.k-shock{background:var(--disruption-tint);border-color:var(--disruption);}
.gm-sp.k-shock>svg{color:var(--disruption);}
.gm-sp.k-boost{background:var(--improvement-tint);border-color:var(--improvement);}
.gm-sp.k-boost>svg{color:var(--improvement);}
.gm-sp.k-hq{background:var(--signal-tint);border-color:var(--signal);}
.gm-sp.k-hq>svg{color:var(--signal-ink);}
.gm-sp.cur{box-shadow:0 0 0 2px var(--signal),0 0 22px -4px var(--glow);z-index:1;}
.gm-sp-l{font-family:var(--font-mono);font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);}
.gm-sp .gm-tok{position:absolute;width:44%;height:auto;aspect-ratio:1;max-width:30px;animation:gm-hop .2s var(--ease);}
.gm-sp .gm-tok svg{width:62%;height:62%;}
.gm-sp .at0{top:-5px;left:-5px;}.gm-sp .at1{top:-5px;right:-5px;}.gm-sp .at2{bottom:-5px;left:-5px;}.gm-sp .at3{bottom:-5px;right:-5px;}
@keyframes gm-hop{0%{transform:translateY(-7px) scale(1.1);}100%{transform:none;}}
.gm-centre{grid-area:2/2/6/6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:12px;border:1px dashed var(--hairline-strong);border-radius:var(--r-lg);background:radial-gradient(60% 60% at 50% 40%,var(--signal-tint),transparent 75%);}
.gm-turn{display:flex;align-items:center;gap:8px;margin:0;font-size:16px;}
.gm-die{width:72px;height:72px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:11px;gap:2px;background:var(--paper);border:1.5px solid var(--hairline-strong);border-radius:16px;box-shadow:0 10px 24px -12px rgba(0,0,0,.6);}
.gm-die i{display:block;border-radius:50%;margin:2px;}
.gm-die i.on{background:var(--navy);}
.gm-die.rolling{animation:gm-roll .26s linear infinite;}
@keyframes gm-roll{0%{transform:rotate(0) translateY(0);}25%{transform:rotate(12deg) translateY(-6px);}50%{transform:rotate(0) translateY(0);}75%{transform:rotate(-12deg) translateY(-4px);}100%{transform:rotate(0);}}
.gm-btn.roll{font-size:16px;padding:12px 26px;}
.gm-note{margin:0;min-height:1.4em;font-size:13.5px;color:var(--muted);max-width:300px;}
.gm-goal-s{margin:0;font-family:var(--font-mono);font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--faint);}
.gm-goal-s b{color:var(--muted);}
.gm-side{flex:0 0 300px;display:flex;flex-direction:column;gap:10px;}
.gm-pl{background:var(--surface);border:1px solid var(--hairline-strong);border-radius:var(--r-md);padding:12px;display:flex;flex-direction:column;gap:10px;transition:border-color var(--t-med),box-shadow var(--t-med);}
.gm-pl.on{border-color:var(--pc);box-shadow:0 0 0 1px var(--pc),0 0 22px -10px var(--pc);}
.gm-pl-h{display:flex;align-items:center;gap:8px;min-width:0;}
.gm-pl-h b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.gm-pl-n{margin-left:auto;font-family:var(--font-mono);font-size:12px;color:var(--muted);white-space:nowrap;}
.gm-badge{font-family:var(--font-mono);font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--navy);background:var(--pc);border-radius:var(--r-pill);padding:2px 8px;}
.gm-feed ul{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--muted);}
.gm-feed li:first-child{color:var(--ink);}

/* card dialog */
.gm-veil{position:fixed;inset:0;z-index:60;background:rgba(4,7,15,.62);display:flex;align-items:center;justify-content:center;padding:16px;}
.gm-card{width:min(600px,100%);max-height:calc(100vh - 32px);overflow:auto;background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:var(--r-lg);box-shadow:var(--shadow-float);padding:22px 24px;display:flex;flex-direction:column;gap:12px;animation:gm-flip .4s var(--ease);}
.gm-card.k-question{border-top:5px solid var(--st);}
.gm-card.k-shock{border-color:var(--disruption);box-shadow:0 0 0 1px var(--disruption),0 0 60px -20px var(--disruption),var(--shadow-float);}
.gm-card.k-boost{border-color:var(--improvement);box-shadow:0 0 0 1px var(--improvement),0 0 60px -20px var(--improvement),var(--shadow-float);}
@keyframes gm-flip{from{opacity:0;transform:perspective(900px) rotateX(-14deg) translateY(18px) scale(.97);}}
.gm-card h2{font-size:22px;line-height:1.2;}
.gm-card-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.gm-flash{display:flex;align-items:center;gap:8px;font-family:var(--font-display);font-size:30px;font-weight:700;letter-spacing:.02em;text-transform:uppercase;animation:gm-shake .5s var(--ease);}
.k-shock .gm-flash{color:var(--disruption-ink);}
.k-boost .gm-flash{color:var(--improvement-ink);animation:gm-pop .5s var(--ease);}
@keyframes gm-shake{0%,100%{transform:none;}20%{transform:translateX(-6px) rotate(-2deg);}40%{transform:translateX(6px) rotate(2deg);}60%{transform:translateX(-4px);}80%{transform:translateX(3px);}}
.gm-big{margin:0;font-size:15px;color:var(--muted);}
.gm-big b{display:block;font-family:var(--font-display);font-size:34px;line-height:1.1;color:var(--ink);}
.gm-story{margin:0;font-size:14.5px;line-height:1.55;color:var(--muted);}
.gm-ask{margin:4px 0 0;font-size:15.5px;}
.gm-ask.steal{color:var(--strain-ink);}
.gm-opts{display:flex;flex-direction:column;gap:8px;}
.gm-opt{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;font-size:15px;color:var(--ink);background:var(--surface-2);border:1.5px solid var(--hairline-strong);border-radius:var(--r-md);padding:12px 14px;cursor:pointer;transition:border-color var(--t-fast),background var(--t-fast),transform var(--t-fast);}
.gm-opt:hover:not(:disabled){border-color:var(--signal);transform:translateX(2px);}
.gm-opt:disabled{cursor:default;}
.gm-opt kbd{font-family:var(--font-mono);font-size:12px;font-weight:700;min-width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--hairline-strong);border-radius:6px;color:var(--muted);flex-shrink:0;}
.gm-opt-t{flex:1;min-width:0;}
.gm-opt.best{border-color:var(--improvement);background:var(--improvement-tint);}
.gm-opt.wrong{border-color:var(--disruption);background:var(--disruption-tint);color:var(--muted);}
.gm-opt:disabled:not(.best):not(.wrong){opacity:.6;}
.gm-mark{color:var(--disruption-ink);font-weight:700;}
.gm-sc{font-family:var(--font-mono);font-weight:700;font-size:14px;}
.gm-opt.best .gm-sc{color:var(--improvement-ink);}
.gm-result{margin:0;border-radius:var(--r-md);padding:10px 14px;font-size:15px;display:flex;flex-direction:column;gap:6px;}
.gm-result p{margin:0;}
.gm-result.ok{background:var(--improvement-tint);}
.gm-result.no{background:var(--surface-2);}
.gm-did{font-size:14px;color:var(--muted);}
.gm-did .kicker{display:block;margin-bottom:2px;}
.gm-outs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:14px;}
.gm-outs li{display:flex;align-items:center;gap:8px;}
.gm-outs .o-hit,.gm-outs .o-lost{color:var(--disruption-ink);}
.gm-outs .o-saved,.gm-outs .o-link,.gm-outs .o-shield,.gm-outs .o-shielded{color:var(--improvement-ink);}
.gm-outs .o-safe,.gm-outs .o-full{color:var(--muted);}
.gm-outs b{color:var(--ink);}
.gm-rescue{display:flex;flex-direction:column;gap:10px;border-top:1px dashed var(--hairline-strong);padding-top:12px;}
.gm-card>.gm-btn{align-self:flex-end;}

/* debrief */
.gm-hero.win{align-items:center;text-align:center;}
.gm-trophy{width:72px;height:72px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--navy);background:var(--signal);box-shadow:0 0 40px -6px var(--glow);animation:gm-pop .6s var(--ease);}
.gm-ranks{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:8px;width:min(560px,100%);}
.gm-ranks li{display:flex;align-items:center;gap:10px;background:var(--surface-2);border:1px solid var(--hairline);border-radius:var(--r-md);padding:8px 12px;text-align:left;}
.gm-ranks li:first-child{border-color:var(--pc);}
.gm-ranks b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.gm-rank{font-family:var(--font-mono);font-weight:700;color:var(--muted);width:14px;}
.gm-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:6px;}
.gm-stories{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.gm-stories a{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--hairline);border-radius:var(--r-md);color:var(--ink);text-decoration:none;background:var(--surface-2);transition:border-color var(--t-fast);}
.gm-stories a:hover{border-color:var(--signal);}
.gm-sid{font-family:var(--font-mono);font-size:12px;color:var(--muted);flex-shrink:0;}
.gm-st{flex:1;min-width:0;font-weight:700;}
.gm-tags{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;}
.gm-tag{font-family:var(--font-mono);font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;border-radius:var(--r-pill);padding:2px 8px;background:var(--signal-tint);color:var(--signal-ink);}
.gm-tag.t-Shock{background:var(--disruption-tint);color:var(--disruption-ink);}
.gm-tag.t-Boost{background:var(--improvement-tint);color:var(--improvement-ink);}
.gm-tag.t-Saveit{background:var(--strain-tint);color:var(--strain-ink);}
.gm-score{font-family:var(--font-mono);font-size:12px;color:var(--muted);white-space:nowrap;min-width:70px;text-align:right;}

/* classic: chunky offset shadows, solid paper */
[data-theme="classic"] .gm-tok{border-color:var(--navy);}
[data-theme="classic"] .gm-sp{box-shadow:0 3px 0 rgba(14,74,102,.12);}
[data-theme="classic"] .gm-sp.cur{box-shadow:0 0 0 3px var(--navy);}
[data-theme="classic"] .gm-die{box-shadow:0 5px 0 rgba(14,74,102,.22);}
[data-theme="classic"] .gm-btn.primary{border-color:var(--navy);box-shadow:0 4px 0 var(--navy);}
[data-theme="classic"] .gm-btn.primary:hover:not(:disabled){box-shadow:0 5px 0 var(--navy);}
[data-theme="classic"] .gm-veil{background:rgba(14,42,59,.5);}
[data-theme="classic"] .gm-chain li.on+li.on::before{background:var(--navy);}

@media (max-width:980px){
  .gm-layout{flex-direction:column;align-items:center;}
  .gm-board{width:min(100%,640px);}
  .gm-side{flex:none;width:min(100%,640px);display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));}
  .gm-feed{grid-column:1/-1;}
}
@media (max-width:640px){
  .gm-setup,.gm-over{padding:18px 14px 48px;}
  .gm-play{padding:12px 10px 32px;}
  .gm-rules,.gm-sources{grid-template-columns:1fr;}
  .gm-board{min-width:0;gap:3px;}
  .gm-sp>svg{width:16px;height:16px;}
  .gm-sp-l{display:none;}
  .gm-centre{gap:6px;padding:6px;}
  .gm-turn{font-size:13px;}
  .gm-die{width:46px;height:46px;padding:7px;border-radius:11px;}
  .gm-btn.roll{font-size:14px;padding:9px 16px;}
  .gm-note{font-size:11.5px;}
  .gm-goal-s{display:none;}
  .gm-card{padding:16px;}
  .gm-card h2{font-size:19px;}
  .gm-big b{font-size:26px;}
  .gm-hero{padding:20px;}
  .gm-score{display:none;}
}
`;
