import React, { useState, useMemo, useEffect, useRef, useCallback, lazy, Suspense } from "react";
import { CASES, TIERS, overallKey, isImprovement, natureLabel, caseById } from "./data/model.js";
import { industryStyle } from "./data/industries.js";
import Icon from "./components/Icon.jsx";
import SeaChart from "./components/SeaChart.jsx";
import Logbook from "./components/Logbook.jsx";
import HelpPage, { HELP_CSS } from "./components/HelpPage.jsx";
import { IMPACT } from "./data/impact.js";
import { buildFlow, flowState, STATE_TXT, RESPONSE_TXT } from "./data/flow.js";
import { CONCEPTS, pickFact, rememberFact } from "./data/facts.js";
import { hasGame } from "./town/games/index.js";
import { lessonForCase } from "./town/lessons.js";

// The 3D game brings three.js with it, so it is only loaded when someone opens it.
const TownPage = lazy(() => import("./town/TownPage.jsx"));

/* =====================================================================
   Future Industry in a Box — Case Library
   UX follows dashboard-ui-mockup-colorful.html:
   grid → mode chooser → guided walkthrough / comic reader → completion.
   Data model (cases.json) is unchanged; this file only maps it to the new UX.
   Icon, industry taxonomy and the CASES/tier data model have moved into
   src/components and src/data — see CLAUDE.md's UI-rework phase plan.
   ===================================================================== */

/* "About us" opens the course's Moodle page in a new tab. */
const MOODLE_URL = "https://moodle.hof-university.de/course/view.php?id=7457";

/* The page itself no longer scrolls (the app is a fixed-height shell) —
   .main-stage is the actual scrolling element now, so this replaces the old
   scrollStageTop() calls used when switching cases/modes. */
function scrollStageTop() {
  document.querySelector(".main-stage")?.scrollTo({ top: 0 });
}

/* ---------------- Page address ---------------- */
/* Why: the open case used to live only in React state, so refreshing the page
   dropped you back on the map, the browser's Back button left the site, and a
   case could not be linked to. The open page is now part of the address:
     #/            map or logbook
     #/FIB-038     that case
     #/help        help page
     #/town        Chain Town, the 3D game (#/town/<page>: see TownPage.jsx)
   The part after "#" never reaches the server, so this needs no routing
   library or server setup and also works in the single-file build. */
function readAddress() {
  const page = window.location.hash.replace(/^#\/?/, "").toLowerCase();
  if (page === "help") return { help: true, town: null, id: null };
  if (page === "town" || page.startsWith("town/")) return { help: false, town: page.slice(5), id: null };
  // An id that doesn't exist (typo, old link) falls back to the map.
  return { help: false, town: null, id: CASES.find((c) => c.id.toLowerCase() === page)?.id ?? null };
}
function goTo(page = "") {
  window.location.hash = `/${page}`;
}

/* ---------------- Data helpers ---------------- */
function narrativeOf(c) {
  return (isImprovement(c) ? c.improvement : c.disruption) || [];
}
function hookOf(c) {
  const narrative = narrativeOf(c);
  const key = isImprovement(c) ? "problem" : "trigger";
  return (
    narrative.find((d) => String(d.label).toLowerCase().includes(key))?.value ||
    narrative[0]?.value ||
    ""
  );
}
function blockTitle(source) {
  return String(source || "")
    .replace(/Decision Analysis\s*/i, "")
    .replace(/^by (the )?company:?/i, "Actual response:")
    .trim();
}
function flatDecisions(c) {
  return (c.decision_blocks || []).flatMap((b) =>
    (b.decisions || []).map((d) => ({ group: blockTitle(b.source), data: d }))
  );
}
/* ---------------- Rating tone (unchanged logic) ---------------- */
function ratingTone(raw) {
  if (raw == null) return null;
  const v = String(raw).toLowerCase();
  if (v.includes("n/a") || v === "neutral" || v === "medium" || v.includes("med")) return "neutral";
  if (v.includes("very high") || v.includes("very poor") || v.includes("collapsed") || v.includes("very low")) return "bad";
  if (v.includes("high") && !v.includes("quality")) return "warn";
  if (v.includes("low") || v.includes("reduced") || v.includes("improved") || v.includes("protected") || v.includes("fast") || v.includes("structurally")) return "good";
  if (v.includes("slow") || v.includes("long") || v.includes("poor")) return "bad";
  return null;
}
function toneColor(tone) {
  switch (tone) {
    case "good": return { fg: "#1F6E63", bg: "#E7F3F1" };
    case "bad": return { fg: "#B8452F", bg: "#FBEAE6" };
    case "warn": return { fg: "#A2720C", bg: "#FDF3DE" };
    default: return { fg: "#5C6D70", bg: "#F3F2EE" };
  }
}

/* =====================================================================
   Comic artwork
   ---------------------------------------------------------------------
   House format is 12 images per case, numbered 1..12, sitting together in
   one folder. A case points at that folder in cases.json:

      "comic": "/comics/FIB-001"

   …or, when a case departs from the 12-png default:

      "comic": { "dir": "/comics/FIB-001", "count": 12, "ext": "png" }

   The reader groups them 4 to a page for the overview and the panel dots,
   matching how the comics are drawn (3 pages x 4 panels).

   Images live in public/, which Vite copies to the build root as-is, so
   public/comics/FIB-001/1.png is served at /comics/FIB-001/1.png.

   A case with no `comic` entry falls back to cards generated from its own
   data, so the mode still works before artwork exists.
   ===================================================================== */
const PANELS_PER_PAGE = 4;
const COMIC_DEFAULTS = { count: 12, ext: "png" };

function generatedPanels(c) {
  const improvement = isImprovement(c);
  const panels = [];
  const nodes = c.normal_flow_nodes || [];
  if (nodes.length) {
    const chain = nodes.map((n) => n.label.replace(/^Node\s*\d+\s*[–—-]\s*/i, "")).join(" → ");
    panels.push({ title: "Business as usual", caption: chain });
  }
  const hook = hookOf(c);
  if (hook) panels.push({ title: improvement ? "Then, a problem surfaced" : "Then, disruption struck", caption: hook });
  flatDecisions(c).forEach((d) => {
    panels.push({ title: "Decision point", caption: d.data["Description"] || d.data["Action"] || "" });
  });
  const scores = (c.decision_scores || []).filter((s) => typeof s[overallKey(s)] === "number");
  if (scores.length) {
    const best = [...scores].sort((a, b) => b[overallKey(b)] - a[overallKey(a)])[0];
    // Why: this used to print `best.label`, but decision_scores rows have no `label`
    // field, only `decision_no` (see CLAUDE.md), so the last generated comic panel
    // read "Best-rated option: undefined" for every case without comic artwork.
    // Look the decision up by its number and show its Description instead.
    const bestDecision = (c.decision_blocks || []).flatMap((b) => b.decisions).find((d) => d.decision_no === best.decision_no);
    const bestName = bestDecision?.["Description"] || `Decision ${best.decision_no}`;
    panels.push({ title: "How it ended", caption: `Best-rated option: ${bestName} — ${best[overallKey(best)].toFixed(1)} / 5` });
  }
  return panels.map((p, i) => ({ ...p, index: i, page: 0, label: `Scene ${i + 1} · ${p.title}` }));
}

function buildComic(c) {
  const raw = c.comic;
  const dir = typeof raw === "string" ? raw : raw?.dir;

  if (dir) {
    const count = raw?.count || COMIC_DEFAULTS.count;
    const ext = raw?.ext || COMIC_DEFAULTS.ext;
    const base = String(dir).replace(/\/+$/, "");
    const panels = Array.from({ length: count }, (_, i) => ({
      index: i,
      page: Math.floor(i / PANELS_PER_PAGE),
      src: `${base}/${i + 1}.${ext}`,
      label: `Panel ${i + 1} of ${count}`,
    }));
    return { kind: "art", perPage: PANELS_PER_PAGE,
             pageCount: Math.ceil(count / PANELS_PER_PAGE), panels };
  }

  // No artwork yet — cards generated from case data.
  return { kind: "generated", perPage: PANELS_PER_PAGE, pageCount: 1, panels: generatedPanels(c) };
}

/* Reads a bitmap's intrinsic size so one panel can be given its true aspect
   ratio — that's what lets a panel fill the stage without letterboxing. */
function useImageSize(src) {
  const [size, setSize] = useState(null);
  useEffect(() => {
    setSize(null);
    if (!src || typeof window === "undefined" || typeof window.Image !== "function") return;
    let alive = true;
    const img = new window.Image();
    img.onload = () => alive && setSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => alive && setSize({ error: true });
    img.src = src;
    return () => { alive = false; };
  }, [src]);
  return size;
}

/* Warms the neighbouring bitmaps so turning panels doesn't flash. */
function usePreload(sources) {
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.Image !== "function") return;
    const imgs = sources.filter(Boolean).map((s) => { const i = new window.Image(); i.src = s; return i; });
    return () => imgs.forEach((i) => { i.onload = null; i.src = ""; });
  }, [sources.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
}

/* =====================================================================
   Small presentational components
   ===================================================================== */
function Chip({ label, value }) {
  const col = toneColor(ratingTone(value));
  return (
    <div className="rating-chip" style={{ background: col.bg }}>
      <span className="rating-chip-label">{label}</span>
      <span className="rating-chip-value" style={{ color: col.fg }}>{String(value)}</span>
    </div>
  );
}

/* "The route": a simple flow diagram, matching the prototype. Small stop
   boxes (name + role only) sit in Source → Make → Move → Sell columns,
   joined by curved links with running beads. The student steps through
   the story with Back/Next (or ← →); nothing advances on its own. Disruption
   cases: business as usual → what went wrong → how it spread → how they
   responded; improvement cases: problem → solution → results. Stepping
   forward, stops change colour one after another along the links
   (SPREAD_S apart), and "How it spread" lists them in that order. The
   response step is the "Your call" answer, so it stays behind a spoiler
   card until the quiz is answered (quizDone) or the student reveals it.
   Tapping a stop shows its description underneath. Layout/state logic
   lives in src/data/flow.js. */
const SPREAD_S = 0.7; // seconds between one stop changing colour and the next
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function flowLayout(f, avail) {
  const cols = f.cols.length;
  const maxN = Math.max(1, ...f.cols.map((col) => col.length));
  const vertical = avail < 600; // phones: flow runs top to bottom
  let W, H, NW, NH, pos;
  if (!vertical) {
    NW = 176; NH = 64;
    const GAPY = 20, MINGAP = 54;
    W = Math.max(avail, cols * NW + (cols - 1) * MINGAP + 8);
    const colGap = cols > 1 ? (W - 8 - cols * NW) / (cols - 1) : 0;
    H = Math.max(maxN * NH + (maxN - 1) * GAPY, NH) + 40;
    pos = f.nodes.map((r) => {
      const col = f.cols[r.col], k = col.indexOf(r), h = col.length * NH + (col.length - 1) * GAPY;
      return { x: 4 + r.col * (NW + colGap), y: (H - h) / 2 + k * (NH + GAPY) };
    });
  } else {
    const GAPX = 8, ROWGAP = 46;
    NH = 62;
    NW = Math.max(104, Math.min(176, (avail - 8 - (maxN - 1) * GAPX) / maxN));
    W = Math.max(avail, maxN * NW + (maxN - 1) * GAPX + 8);
    H = cols * NH + (cols - 1) * ROWGAP + 8;
    pos = f.nodes.map((r) => {
      const col = f.cols[r.col], k = col.indexOf(r), w = col.length * NW + (col.length - 1) * GAPX;
      return { x: (W - w) / 2 + k * (NW + GAPX), y: 4 + r.col * (NH + ROWGAP) };
    });
  }
  const paths = f.edges.map((e) => {
    const a = pos[e.a], b = pos[e.b];
    if (!vertical) {
      const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2, dx = (x2 - x1) / 2;
      return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
    }
    const x1 = a.x + NW / 2, y1 = a.y + NH, x2 = b.x + NW / 2, y2 = b.y, dy = (y2 - y1) / 2;
    return `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
  });
  return { W, H, NW, NH, pos, paths, vertical };
}

function RouteFlow({ c, quizDone, onToQuiz }) {
  const f = useMemo(() => buildFlow(c), [c]);
  const [view, setView] = useState({ i: 0, prev: 0 }); // current step, and the one before it
  const [sel, setSel] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const scrollRef = useRef(null);
  const nextRef = useRef(null);
  const avail = useWidth(scrollRef);
  const last = f.moments.length - 1;

  if (!f.nodes.length) return <EmptyWithFact>No flow nodes in the workbook for this case yet.</EmptyWithFact>;

  const go = (i) => setView((v) => ({ i: Math.max(0, Math.min(last, i)), prev: v.i }));
  const m = f.moments[view.i];
  // The response step is the quiz answer: hold the diagram on the step
  // before it until the quiz is answered or the student asks to see it.
  const locked = !!m.response && !quizDone && !revealed;
  const shown = locked ? f.moments[view.i - 1] : m;
  const S = flowState(f, shown);
  const L = flowLayout(f, avail || 900);
  const selNode = f.nodes[sel] || f.nodes[0];

  // Stepping forward, stops that change colour light up one after another,
  // following the links from where the change started. Back is instant.
  const forward = view.i > view.prev && !locked && !reducedMotion();
  const before = forward ? flowState(f, f.moments[view.prev]) : S;
  const changed = S.ns.map((st, i) => st !== before.ns[i]);
  const dist = shown.from ? f.distFrom(shown.from) : null;
  const levels = dist ? [...new Set(dist.filter((_, i) => changed[i]))].sort((a, b) => a - b) : [];
  const delayOf = (i) => (forward && dist && changed[i] ? levels.indexOf(dist[i]) * SPREAD_S : 0);
  const edgeDelay = (e) => Math.max(delayOf(e.a), delayOf(e.b));

  // "How it spread": the hit stops, grouped by how far down the chain they are.
  const order = m.spread && dist
    ? [...new Set(f.nodes.map((_, i) => i).filter((i) => S.ns[i] !== "ok").map((i) => dist[i]))]
        .sort((a, b) => a - b)
        .map((d) => f.nodes.map((n, i) => ({ n, i })).filter(({ i }) => S.ns[i] !== "ok" && dist[i] === d))
    : null;
  const stateText = (st) => (shown.response && RESPONSE_TXT[st]) || STATE_TXT[st];

  const onKey = (e) => {
    if (e.key === "ArrowRight") go(view.i + 1);
    else if (e.key === "ArrowLeft") go(view.i - 1);
    else return;
    e.preventDefault(); // so the comic reader's page-wide arrow keys skip it
  };

  return (
    <div className="flow-card" onKeyDown={onKey}>
      <div className="flow-top">
        <div className="flow-step-head">
          <span className={`moment-pill ${m.tone}`}>{m.label}</span>
          <span className="flow-count">Step {view.i + 1} of {last + 1}</span>
        </div>
        <div className="flow-legend">
          <span><i className="lk flow" />flowing</span>
          <span><i className="lk thin" />thinning</span>
          {isImprovement(c) || shown.response ? <span><i className="lk boost" />{shown.response ? "fix lands here" : "faster"}</span> : <span><i className="lk cut" />cut</span>}
        </div>
      </div>

      <div className="flow-scroll" ref={scrollRef}>
        <div className="flow-stage" style={{ width: L.W, height: L.H }}>
          <svg className="flow-svg" width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} aria-hidden="true">
            {L.paths.map((d, k) => {
              const st = { transitionDelay: `${edgeDelay(f.edges[k])}s` };
              return (
                <React.Fragment key={k}>
                  <path className={`rail ${S.es[k]}`} d={d} style={st} />
                  <path className={`beads ${S.es[k]}`} d={d} style={st} />
                </React.Fragment>
              );
            })}
          </svg>
          {f.nodes.map((r, i) => (
            <button
              key={i}
              className={`fnode ${S.ns[i]}${sel === i ? " sel" : ""}${L.vertical ? " small" : ""}${forward && changed[i] ? " lit" : ""}`}
              style={{ left: L.pos[i].x, top: L.pos[i].y, width: L.NW, height: L.NH, "--d": `${delayOf(i)}s`, animationDelay: `${delayOf(i)}s` }}
              aria-pressed={sel === i}
              title={r.name}
              onClick={() => setSel(i)}
            >
              <b>{r.title}</b>
              <span>{r.sub}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="timeline">
        <button className="tl-nav" onClick={() => go(view.i - 1)} disabled={view.i === 0} aria-label="Previous step">
          <Icon name="arrowLeft" size={16} />
        </button>
        <div className="tl-track">
          {f.moments.map((x, i) => (
            <button
              key={i}
              className={`tl-step ${x.tone}${i === view.i ? " on" : ""}${i < view.i ? " past" : ""}`}
              aria-current={i === view.i ? "step" : undefined}
              onClick={() => go(i)}
            >
              <span className="tl-dot" />
              <span className="tl-label">{x.label}</span>
            </button>
          ))}
        </div>
        <button className="tl-nav next" ref={nextRef} onClick={() => go(view.i === last ? 0 : view.i + 1)}>
          {view.i === last ? "Start again" : <>Next <Icon name="arrowRight" size={16} /></>}
        </button>
      </div>

      <div className="moment-body" aria-live="polite">
        {locked ? (
          <div className="flow-locked">
            <p><b>Spoiler ahead.</b> This step shows the move that scored highest, which is the answer to the quiz below.</p>
            <div className="reveal-actions">
              <button className="step-btn primary" onClick={() => { setRevealed(true); nextRef.current?.focus(); }}>Show how they responded</button>
              {onToQuiz && <button className="step-btn line" onClick={onToQuiz}>Try the quiz first</button>}
            </div>
          </div>
        ) : (
          <>
            {m.response && (
              <div className="flow-response">
                <span className="dno">#{m.response.no}</span>
                <b>{m.response.title}</b>
                <span className="flow-response-score">top score, {m.response.score.toFixed(1)} / 5</span>
              </div>
            )}
            <p className="moment-text">{m.text}</p>
            {order && order.length > 1 && (
              <div className="spread-order">
                <span className="spread-label">How it spread</span>
                {order.map((group, k) => (
                  <React.Fragment key={k}>
                    {k > 0 && <Icon name="arrowRight" size={13} />}
                    <span className="spread-group" style={{ animationDelay: forward ? `${k * SPREAD_S}s` : "0s" }}>
                      {group.map(({ n, i }) => (
                        <button key={i} className={`spread-stop ${S.ns[i]}`} onClick={() => setSel(i)}>{n.title}</button>
                      ))}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flow-detail">
        <b>{selNode.title}</b>{" "}
        <span className={`fd-state ${S.ns[sel]}`}>· {stateText(S.ns[sel])}</span>
        {selNode.desc && <p>{selNode.desc}</p>}
      </div>
    </div>
  );
}

/* "Your call": a multiple-choice quiz, matching the prototype. The options
   are the company's own scored decisions (first decision block); the player
   picks the one they think scored highest. A right first guess says so; a
   wrong one marks the pick red, the winner(s) green, and offers another go. */
function YourCall({ c, onToLab, onAnswered }) {
  const opts = useMemo(
    () => (c.decision_blocks?.[0]?.decisions || []).filter((d) => c.scores[d.decision_no]?.overall != null),
    [c]
  );
  const [pick, setPick] = useState(null);
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState(null);

  if (opts.length < 2) return <EmptyWithFact>Not enough scored options for a prediction here yet.</EmptyWithFact>;

  const score = (no) => c.scores[no].overall;
  const best = Math.max(...opts.map((d) => score(d.decision_no)));
  const winners = opts.filter((d) => score(d.decision_no) === best);
  const answered = pick != null;
  const right = answered && score(pick) === best;

  const choose = (no) => {
    setPick(no);
    onAnswered?.();
    if (score(no) !== best) { setTried(true); setShake(no); }
  };

  return (
    <div className="predict">
      <div className="opts">
        {opts.map((d) => {
          const no = d.decision_no, sc = score(no);
          const cls = !answered ? "" : sc === best ? "right" : no === pick ? "wrong" : "";
          return (
            <button
              key={no}
              className={`opt ${cls}${shake === no ? " shake" : ""}`}
              disabled={answered}
              onClick={() => choose(no)}
              onAnimationEnd={() => setShake(null)}
            >
              <span className="dno">#{no}</span>
              <span className="otitle">{d["Description"] || `Decision ${no}`}</span>
              {answered && <span className="osc">{sc.toFixed(1)}</span>}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="reveal" role="status">
          <b>{right ? (tried ? "Got there." : "Spot on.") : "Not this time."}</b>{" "}
          {winners.map((d) => "#" + d.decision_no).join(" and ")} {winners.length > 1 ? "tie" : "scores highest"} at{" "}
          <b>{best.toFixed(1)} / 5</b>.
          <div className="reveal-actions">
            <button className="step-btn primary" onClick={onToLab}>
              See every option in the Decision lab <Icon name="arrowRight" size={15} />
            </button>
            {!right && <button className="step-btn line" onClick={() => setPick(null)}>Guess again</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function DecisionDetail({ d, full }) {
  const skip = new Set(["decision_no", "Description", "Action", "Best when"]);
  const ratingKeys = Object.keys(d).filter((k) => !skip.has(k));
  return (
    <>
      {d["Action"] && <p className="step-text">{d["Action"]}</p>}
      {full && ratingKeys.length > 0 && (
        <div className="rating-row">
          {ratingKeys.map((k) => <Chip key={k} label={k} value={d[k]} />)}
        </div>
      )}
      {full && d["Best when"] && (
        <div className="best-when">
          Best when {d["Best when"].charAt(0).toLowerCase() + d["Best when"].slice(1)}
        </div>
      )}
    </>
  );
}

function ScoreRanking({ scores }) {
  const sorted = [...scores]
    .filter((s) => typeof s[overallKey(s)] === "number")
    .sort((a, b) => b[overallKey(b)] - a[overallKey(a)]);
  return (
    <div className="score-list">
      {sorted.map((s, i) => {
        const val = s[overallKey(s)];
        return (
          <div className="score-row" key={i}>
            <span className="score-name">Decision {s.decision_no}</span>
            <div className="kpi-bar-track">
              <div className={`kpi-bar-fill ${i === 0 ? "up" : "down"}`} style={{ width: `${(val / 5) * 100}%` }} />
            </div>
            <span className="score-val">{val.toFixed(1)}</span>
          </div>
        );
      })}
    </div>
  );
}

function ImpactTable({ rows }) {
  const cols = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => Object.keys(r).forEach((k) => k !== "decision_no" && set.add(k)));
    return Array.from(set);
  }, [rows]);
  return (
    <div className="impact-wrap">
      <table className="impact-table">
        <thead>
          <tr>
            <th>Decision</th>
            {cols.map((c) => <th key={c}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="impact-label">Decision {r.decision_no}</td>
              {cols.map((c) => {
                const col = toneColor(ratingTone(r[c]));
                return (
                  <td key={c} style={{ color: r[c] != null ? col.fg : "#8A8B85" }}>
                    {r[c] != null ? String(r[c]) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* =====================================================================
   Case detail: voyage page (hero + sticky section nav + sections)
   ===================================================================== */
/* Hero — sea-gradient band + white card, matching the prototype's compact
   hero (tags row, title, hook text). No mission/star objectives here —
   those are gamification, deferred. Brand & group / scale (shown in the
   old plain header) aren't part of the prototype's hero either, so they're
   dropped here rather than carried over; Case file is the place for that
   kind of supporting detail if it's wanted back. */
function DetailHero({ c, onBack }) {
  const style = industryStyle(c);
  const tier = TIERS[c.tier];
  const improvement = isImprovement(c);
  // the case's own game, or the level of Chain Town that teaches its idea
  const lesson = !hasGame(c.id) && lessonForCase(c.id);
  const play = hasGame(c.id) ? c.id : lesson?.id;
  return (
    <div className="hero-sea">
      <div className="hero-inner">
        <button className="back-pill" onClick={onBack}>
          <Icon name="arrowLeft" size={14} /> Back to all cases
        </button>
        <div className="hero-card">
          <div className="hero-badge" style={{ background: style.bg }}>
            <Icon name={style.icon} size={28} color={style.fg} />
          </div>
          <div className="hero-main">
            <div className="hero-tags">
              <span className="tag">{c.id}</span>
              <span className="tag tier" style={{ background: `${tier.hex}26`, color: tier.hex }}>
                <span className="lb-sig" style={{ color: tier.hex }}>
                  {[0, 1, 2, 3].map((b) => <i key={b} className={b <= c.tier ? "on" : ""} style={{ height: 3 + b * 3 }} />)}
                </span>
                {tier.name}
              </span>
              <span className={`tag ${improvement ? "imp" : "dis"}`}>{natureLabel(c)}</span>
            </div>
            <h1 className="hero-title">{c.name}</h1>
            <p className="hero-sub">{hookOf(c)}</p>
            {play && (
              <button className="hero-play" onClick={() => goTo(`town/${play}`)}>
                <Icon name="play" size={14} /> <span>{lesson ? <>Play this idea: <b>{lesson.name.term}</b></> : <b>Play this case</b>}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* Impact: four headline-number tiles per case (src/data/impact.js), the
   first one emphasised, with an optional before/after bar pair. */
const IMPACT_ICON = { hit: "trendDown", lift: "trendUp", info: "dot" };
function ImpactGrid({ items }) {
  return (
    <div className="impact-grid">
      {items.map((it, i) => {
        const t = it.t || "info";
        const [before, after, max, beforeLabel, afterLabel] = it.cmp || [];
        return (
          <div className={`stat-tile ${t}${i === 0 ? " big" : ""}`} key={i}>
            <div className="stat-ico"><Icon name={IMPACT_ICON[t]} size={17} /></div>
            <div className="stat-v">{it.v}</div>
            <div className="stat-l">{it.l}</div>
            {it.cmp && (
              <div className="cmp">
                <div className="cmp-row">
                  <span>Before</span>
                  <div className="cmp-track"><i style={{ width: `${(before / max) * 100}%` }} /></div>
                  <b>{beforeLabel ?? before}</b>
                </div>
                <div className="cmp-row now">
                  <span>After</span>
                  <div className="cmp-track"><i style={{ width: `${(after / max) * 100}%` }} /></div>
                  <b>{afterLabel ?? after}</b>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* "Did you know?" — a random supply chain fact (src/data/facts.js), picked
   fresh every time the card mounts, then swapped for a new one every
   FACT_SECONDS (the thin bar along the bottom shows the countdown). The
   timer pauses while the mouse is over the card, while it has keyboard
   focus, or while the browser tab is hidden.
   Where the fact maps to a concept, a small "You're learning" line names it;
   where it maps to cases, "See it happen" links open them (only when onOpen
   is given). `prefer` narrows the pool, e.g. to facts about the case being
   viewed; the rotation goes through those first, then all facts. */
const FACT_SECONDS = 10;
const shortCaseName = (id) => {
  const name = caseById(id)?.name || id;
  return name.split(/\s+[—–]\s+|\s*\(/)[0];
};
function FactCard({ variant = "inline", prefer, currentCaseId, onOpen, onClose }) {
  const [fact, setFact] = useState(() => pickFact(prefer));
  const [turn, setTurn] = useState(0); // restarts the countdown bar, even if the same fact comes back
  const seen = useRef([]);
  const [hover, setHover] = useState(false);
  const [kbFocus, setKbFocus] = useState(false);
  const [tabHidden, setTabHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  useEffect(() => {
    rememberFact(fact.id);
    if (!seen.current.includes(fact.id)) seen.current.push(fact.id);
  }, [fact.id]);
  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  const next = () => { setFact(pickFact(prefer, seen.current)); setTurn((t) => t + 1); };
  const paused = hover || kbFocus || tabHidden;
  const concept = fact.concept ? CONCEPTS[fact.concept] : null;
  const links = onOpen ? (fact.cases || []).filter((id) => id !== currentCaseId && caseById(id)) : [];
  return (
    <aside
      className={`fact fact-${variant}${paused ? " is-paused" : ""}`}
      aria-label="Supply chain fact"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }}
      onPointerLeave={() => setHover(false)}
      // Only keyboard focus pauses: a mouse click leaves focus on the button,
      // which would otherwise stop the rotation until the reader clicks away.
      onFocus={(e) => { if (e.target.matches?.(":focus-visible")) setKbFocus(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setKbFocus(false); }}
    >
      <div className="fact-head">
        <span className="fact-badge"><Icon name="bulb" size={14} /> Did you know?</span>
        <button className="fact-btn" onClick={next} aria-label="Show another fact">Another</button>
        {onClose && (
          <button className="fact-btn fact-icon-btn" onClick={onClose} aria-label="Minimise fact"><Icon name="close" size={14} /></button>
        )}
      </div>
      <div className="fact-body" key={turn}>
        <p className="fact-text">{fact.text}</p>
        {concept && (
          <p className="fact-concept">
            <span className="fact-concept-label">You're learning</span> <b>{concept.name}</b>: {concept.line}
          </p>
        )}
        {links.length > 0 && (
          <div className="fact-links">
            See it happen
            {links.map((id) => (
              <button key={id} className="fact-link" onClick={() => onOpen(id)}>
                {id} · {shortCaseName(id)} <Icon name="arrowRight" size={13} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="fact-timer" aria-hidden="true">
        <i
          key={turn}
          style={{ animationDuration: `${FACT_SECONDS}s`, animationPlayState: paused ? "paused" : "running" }}
          onAnimationEnd={next}
        />
      </div>
    </aside>
  );
}

/* A section with no data yet: say so, and fill the gap with a fact. */
function EmptyWithFact({ children }) {
  return (
    <div className="missing">
      {children}
      <FactCard variant="plain" />
    </div>
  );
}

/* Prototype-style section heading: big title + a one-line intro. */
function SectionHead({ title, intro }) {
  return (
    <div className="sec-head">
      <h2>{title}</h2>
      {intro && <p className="intro">{intro}</p>}
    </div>
  );
}

/* One panel at reading size. Clicking it hands off to the full-screen overlay. */
function ComicPanelImage({ panel, onOpen }) {
  const size = useImageSize(panel.src);

  if (size?.error) {
    return (
      <div className="comic-missing">
        <Icon name="image" size={30} />
        <p>Panel artwork didn’t load.</p>
        <code>{panel.src}</code>
      </div>
    );
  }

  const aspect = size ? size.w / size.h : 3 / 2;

  return (
    <button className="comic-open" onClick={onOpen} aria-label={`Open ${panel.label} full screen`}>
      <div className="comic-frame" style={{ "--a": aspect, aspectRatio: `${aspect}` }}>
        {!size && <div className="comic-skeleton" />}
        <img className="comic-bitmap" src={panel.src} alt={panel.label} draggable="false" />
        <span className="comic-open-badge"><Icon name="expand" size={14} /> Click to enlarge</span>
      </div>
    </button>
  );
}

/* The four panels of the current page at once — click one to read it full size. */
function ComicPageView({ comic, pageIndex, activeIndex, onPick }) {
  const pagePanels = comic.panels.filter((p) => p.page === pageIndex);
  return (
    <div className="comic-pagegrid">
      {pagePanels.map((p) => (
        <button
          key={p.index}
          className={`comic-thumb ${p.index === activeIndex ? "active" : ""}`}
          onClick={() => onPick(p.index)}
          aria-label={`Read ${p.label}`}
        >
          <img src={p.src} alt={p.label} draggable="false" />
        </button>
      ))}
    </div>
  );
}

/* Full-screen overlay: one panel filling the viewport, with prev / next / exit.
   It drives the same index as the reader, so closing leaves you on the panel
   you stopped at rather than snapping back. */
function ComicLightbox({ panels, index, onIndex, onClose }) {
  const panel = panels[index];
  const isFirst = index === 0;
  const isLast = index === panels.length - 1;

  usePreload([panels[index - 1]?.src, panels[index + 1]?.src]);

  // Lock the page behind the overlay.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKey = (e) => {
      if (e.defaultPrevented) return;
      if (e.key === "ArrowRight") { if (!isLast) onIndex(index + 1); }
      else if (e.key === "ArrowLeft") { if (!isFirst) onIndex(index - 1); }
      else if (e.key === "Escape") onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, isFirst, isLast, onIndex, onClose]);

  return (
    <div className="comic-lightbox" role="dialog" aria-modal="true" aria-label={panel.label}>
      {/* Clicking anywhere off the artwork exits. */}
      <div className="comic-lb-backdrop" onClick={onClose} />

      <button className="comic-lb-exit" onClick={onClose}>
        <Icon name="close" size={17} /> Exit
      </button>

      <button className="comic-lb-arrow prev" onClick={() => onIndex(index - 1)}
              disabled={isFirst} aria-label="Previous panel">
        <Icon name="arrowLeft" size={26} />
      </button>

      <img className="comic-lb-img" src={panel.src} alt={panel.label} draggable="false" />

      <button className="comic-lb-arrow next" onClick={() => onIndex(index + 1)}
              disabled={isLast} aria-label="Next panel">
        <Icon name="arrowRight" size={26} />
      </button>

      <div className="comic-lb-counter">{panel.label}</div>
    </div>
  );
}

function ComicMode({ c, onFinish }) {
  const comic = useMemo(() => buildComic(c), [c]);
  const [index, setIndex] = useState(0);
  const [view, setView] = useState("panel");   // opens on a single panel; "page" is the 2x2 overview
  const [lightbox, setLightbox] = useState(false);
  const col = industryStyle(c);

  const panels = comic.panels;
  const panel = panels[index];
  const pageIndex = panel?.page ?? 0;
  const hasArt = comic.kind !== "generated";

  // Keep the neighbouring panels warm so turning pages doesn't flash.
  usePreload([panels[index - 1]?.src, panels[index + 1]?.src, panels[index + 2]?.src]);

  const go = (d) => setIndex((i) => Math.min(panels.length - 1, Math.max(0, i + d)));

  // The overlay owns the keyboard while it's open.
  useEffect(() => {
    if (typeof window === "undefined" || lightbox) return;
    const onKey = (e) => {
      if (e.defaultPrevented) return; // e.g. the flow diagram's own arrow keys
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key.toLowerCase() === "o" && hasArt) setView((v) => (v === "panel" ? "page" : "panel"));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, hasArt, panels.length]);

  if (!panels.length) return <p className="muted">No comic content available for this case yet.</p>;

  const isFirst = index === 0;
  const isLast = index === panels.length - 1;

  return (
    <div className="comic-reader">
      <div className="comic-toolbar">
        <div className="comic-position">
          <strong>Panel {index + 1}</strong>
          <span>of {panels.length}</span>
          {comic.pageCount > 1 && <span className="comic-pagetag">Page {pageIndex + 1} / {comic.pageCount}</span>}
        </div>
        {hasArt && (
          <div className="comic-tools">
            <button className={`comic-tool ${view === "page" ? "on" : ""}`} onClick={() => setView(view === "panel" ? "page" : "panel")}>
              <Icon name="grid" size={14} /> {view === "panel" ? "Whole page" : "Single panel"}
            </button>
          </div>
        )}
      </div>

      <div className="comic-stage">
        {!hasArt ? (
          <div className="comic-placeholder" style={{ "--dot-color": col.fg }}>
            <div className="comic-placeholder-bg" />
            <div className="comic-placeholder-scene"><Icon name={col.icon} size={110} color={col.fg} /></div>
            <div className="comic-placeholder-caption">
              <span className="comic-caption-label">{panel.label}</span>
              <p>{panel.caption}</p>
            </div>
          </div>
        ) : view === "panel" ? (
          <ComicPanelImage panel={panel} onOpen={() => setLightbox(true)} />
        ) : (
          <ComicPageView comic={comic} pageIndex={pageIndex} activeIndex={index}
                         onPick={(i) => { setIndex(i); setView("panel"); }} />
        )}
      </div>

      <div className="comic-nav-row">
        <button className="step-btn ghost" disabled={isFirst} onClick={() => go(-1)}>
          <Icon name="arrowLeft" size={15} /> Back
        </button>
        <div className="comic-dots" role="tablist" aria-label="Comic panels">
          {panels.map((p, i) => (
            <button
              key={i}
              className={`comic-dot ${i === index ? "active" : ""} ${comic.pageCount > 1 && i % comic.perPage === 0 && i > 0 ? "page-break" : ""}`}
              onClick={() => setIndex(i)}
              aria-label={p.label}
              aria-selected={i === index}
              role="tab"
            />
          ))}
        </div>
        <button className="step-btn primary" onClick={() => (isLast ? onFinish() : go(1))}>
          {isLast ? "Finish" : "Next"} {!isLast && <Icon name="arrowRight" size={15} />}
        </button>
      </div>

      <div className="comic-hint">
        {hasArt
          ? "Click a panel to open it full screen · ← → to turn panels · O for the whole page"
          : "Preview panels — this shows the flow only. Point this case at its artwork folder with `\"comic\": \"comics/" + c.id + "\"` in cases.json."}
      </div>

      {lightbox && hasArt && (
        <ComicLightbox panels={panels} index={index} onIndex={setIndex} onClose={() => setLightbox(false)} />
      )}
    </div>
  );
}

/* Matches the prototype's voyage-page sections, all always on the page at
   once instead of behind a pick-a-mode chooser. Impact is scaffolded (nav
   entry + stat-tile UI) even though no case has `impact` data yet — see
   CLAUDE.md. It shows a "coming soon" placeholder until that's extracted
   from the sheet, same as a case with no comic artwork does. */
/* One title per section, shown both as the section heading and in the
   sticky section nav, so the two always match. `imp` = improvement case. */
const SECTIONS = [
  { id: "sec-comic", title: () => "Comic", icon: "speech" },
  { id: "sec-impact", title: (imp) => (imp ? "The payoff in numbers" : "The damage in numbers"), icon: "zap" },
  { id: "sec-route", title: () => "Follow the flow", icon: "route" },
  { id: "sec-call", title: (imp) => (imp ? "Which move would you back?" : "Alarm! What do you do first?"), icon: "bulb" },
  { id: "sec-lab", title: () => "Decision lab", icon: "sliders" },
  { id: "sec-file", title: () => "Case file", icon: "file" },
];
const sectionTitle = (id, imp) => SECTIONS.find((s) => s.id === id).title(imp);

function SectionNav({ active, onJump, improvement }) {
  return (
    <div className="secbar">
      <div className="secbar-inner">
        {SECTIONS.map((s) => (
          <button key={s.id} className={`seclink ${active === s.id ? "current" : ""}`} onClick={() => onJump(s.id)}>
            <Icon name={s.icon} size={14} /> {s.title(improvement)}
          </button>
        ))}
      </div>
    </div>
  );
}

function FileFold({ title, children }) {
  return (
    <details className="file">
      <summary>{title}</summary>
      <div className="file-body">{children}</div>
    </details>
  );
}

function CaseDetail({ c, onBack, onPrev, onNext, onOpenCase, onOpenHelp }) {
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  const [quizDone, setQuizDone] = useState(false); // unlocks the route's "How they responded" step
  const sectionRefs = useRef({});

  useEffect(() => { scrollStageTop(); setActiveSection(SECTIONS[0].id); }, [c.id]);

  // Scroll-spy: highlight whichever section is nearest the top of the
  // scrolling pane (.main-stage — the page itself doesn't scroll, see
  // scrollStageTop above), not the browser viewport.
  useEffect(() => {
    const root = document.querySelector(".main-stage");
    if (!root || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActiveSection(hit.target.id);
      },
      { root, rootMargin: "-10% 0px -75% 0px", threshold: 0 }
    );
    SECTIONS.forEach((s) => { const el = sectionRefs.current[s.id]; if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [c.id]);

  const jump = (id) => sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  const setSectionRef = (id) => (el) => { sectionRefs.current[id] = el; };

  const narrative = narrativeOf(c);
  const improvement = isImprovement(c);
  const narrativeHeading = improvement ? "What they changed" : "What happened";
  const impact = IMPACT[c.id] || [];

  return (
    <>
      <DetailHero c={c} onBack={onBack} />

      <SectionNav active={activeSection} onJump={jump} improvement={improvement} />

      <div className="detail voyage-sections">
        <section id="sec-comic" ref={setSectionRef("sec-comic")} className="voyage-section">
          <SectionHead title={sectionTitle("sec-comic", improvement)} />
          {c.comic && (
            <p className="ai-note">
              <Icon name="image" size={14} /> Comic artwork made with the help of AI.{" "}
              <button className="link-btn" onClick={onOpenHelp}>What this means</button>
            </p>
          )}
          <ComicMode c={c} onFinish={() => {}} />
        </section>

        <section id="sec-impact" ref={setSectionRef("sec-impact")} className="voyage-section">
          <SectionHead title={sectionTitle("sec-impact", improvement)} />
          {impact.length ? (
            <ImpactGrid items={impact} />
          ) : (
            <EmptyWithFact>Impact figures for {c.id} aren't in src/data/impact.js yet.</EmptyWithFact>
          )}
        </section>

        <section id="sec-route" ref={setSectionRef("sec-route")} className="voyage-section">
          <SectionHead
            title={sectionTitle("sec-route", improvement)}
            intro={`Go step by step with Next (or the ← → keys) to watch ${improvement ? "the change land" : "the break spread"}. Tap a stop to see what it does.`}
          />
          <RouteFlow c={c} quizDone={quizDone} onToQuiz={() => jump("sec-call")} />
        </section>

        <section id="sec-call" ref={setSectionRef("sec-call")} className="voyage-section">
          <SectionHead
            title={sectionTitle("sec-call", improvement)}
            intro="Pick the move you think scored highest. First guess counts."
          />
          <YourCall c={c} onToLab={() => jump("sec-lab")} onAnswered={() => setQuizDone(true)} />
        </section>

        <section id="sec-lab" ref={setSectionRef("sec-lab")} className="voyage-section">
          <SectionHead title={sectionTitle("sec-lab", improvement)} intro="Every option on the table, with how it rates." />
          {(c.decision_blocks || []).map((block, i) => (
            <div key={i} style={{ marginBottom: 28 }}>
              <div className="flow-label">{blockTitle(block.source) || "Decisions"}</div>
              <div className="decision-grid">
                {block.decisions.map((d, j) => (
                  <div className="decision-block" key={j}>
                    {/* The number comes from decision_no, the same one the quiz shows,
                        so it doesn't have to be typed into the name in Excel ("D1 – ..."). */}
                    <div className="decision-block-title">
                      <span className="dno">#{d.decision_no ?? j + 1}</span>
                      {d["Description"] || `Decision ${d.decision_no ?? j + 1}`}
                    </div>
                    <DecisionDetail d={d} full />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* The long-form text lives here, folded away (as in the prototype),
            so the sections above stay light. Normal KPI conditions are
            collapsed by default rather than shown on the route. */}
        <section id="sec-file" ref={setSectionRef("sec-file")} className="voyage-section">
          <SectionHead title={sectionTitle("sec-file", improvement)} intro="The full write-up, for when you want the detail." />
          <div className="files">
            {narrative.length > 0 && (
              <FileFold title={narrativeHeading}>
                <div className="story">
                  {narrative.map((s, i) => (
                    <div className="story-card" key={i}>
                      <div className="story-label">{s.label}</div>
                      <div className="story-text">{String(s.value)}</div>
                    </div>
                  ))}
                </div>
              </FileFold>
            )}
            {c.brand_group && <FileFold title="Who was involved"><p className="file-text">{c.brand_group}</p></FileFold>}
            {c.scale && <FileFold title="Scale"><p className="file-text">{c.scale}</p></FileFold>}
            {c.kpis?.length > 0 && (
              <FileFold title={`Normal KPI conditions (${c.kpis.length})`}>
                <div className="kpi-grid">
                  {c.kpis.map((k, i) => (
                    <div className="kpi" key={i}><b>{k.label}</b><span>{String(k.value)}</span></div>
                  ))}
                </div>
              </FileFold>
            )}
            {c.decisions_impact_summary?.length > 0 && (
              <FileFold title="Decision impact summary">
                <ImpactTable rows={c.decisions_impact_summary} />
              </FileFold>
            )}
            {c.decision_scores?.length > 0 && (
              <FileFold title="Scored ranking (out of 5)">
                <ScoreRanking scores={c.decision_scores} />
              </FileFold>
            )}
          </div>
        </section>
      </div>

      <div className="detail detail-fact">
        <FactCard
          prefer={(f) => (f.cases || []).includes(c.id)}
          currentCaseId={c.id}
          onOpen={onOpenCase}
        />
      </div>

      <div className="detail-nav">
        <button className="nav-btn" onClick={onPrev}><Icon name="arrowLeft" size={15} /> Previous case</button>
        <button className="nav-btn next" onClick={onNext}>Next case <Icon name="arrowRight" size={15} /></button>
      </div>
    </>
  );
}

/* =====================================================================
   App
   ===================================================================== */
export default function App() {
  // Which case / help page is open. Only the address changes these (see the
  // "hashchange" effect below); buttons call goTo() instead of setting them.
  const [selected, setSelected] = useState(() => readAddress().id);
  const [helpOpen, setHelpOpen] = useState(() => readAddress().help);
  const [townPage, setTownPage] = useState(() => readAddress().town); // null = not in the game
  const townOpen = townPage !== null;
  const [tierFilter, setTierFilter] = useState(null); // null | 0-3
  const [view, setView] = useState("chart"); // "chart" | "logbook"
  // The top bar starts folded away so the islands get the whole screen;
  // the floating "Menu" button opens it, "Hide" inside the bar closes it.
  const [navOpen, setNavOpen] = useState(false);
  const barOpen = navOpen && !townOpen; // the game has its own bar
  // The map's fact card shrinks to a small pill (so it never permanently
  // hides a port); tapping the pill brings it back with a new fact.
  const [mapFactMin, setMapFactMin] = useState(false);

  const filtered = useMemo(() => {
    return tierFilter == null ? CASES : CASES.filter((c) => c.tier === tierFilter);
  }, [tierFilter]);

  const selectedCase = selected ? CASES.find((c) => c.id === selected) : null;

  // Prev/next follow the current filtered list when the open case is in it.
  const navList = selectedCase && filtered.some((c) => c.id === selectedCase.id) ? filtered : CASES;
  const step = (dir) => {
    const i = navList.findIndex((c) => c.id === selected);
    goTo(navList[(i + dir + navList.length) % navList.length].id);
  };

  // Covers our own buttons as well as the browser's Back/Forward and typed links.
  useEffect(() => {
    const onAddressChange = () => {
      const { help, town, id } = readAddress();
      setHelpOpen(help);
      setTownPage(town);
      // Help sits on top of whatever was open, so keep the case underneath.
      if (!help) setSelected(id);
      scrollStageTop();
    };
    window.addEventListener("hashchange", onAddressChange);
    return () => window.removeEventListener("hashchange", onAddressChange);
  }, []);

  const openCase = (id) => goTo(id);
  const visibleIds = useMemo(() => new Set(filtered.map((c) => c.id)), [filtered]);
  const backToGrid = useCallback(() => goTo(), []);
  const openHelp = () => { setNavOpen(false); goTo("help"); };
  const openTown = useCallback((page = "") => { setNavOpen(false); goTo(page ? `town/${page}` : "town"); }, []);
  // Back on the help page returns to the case (or map) it was opened from.
  const closeHelp = () => goTo(selected ?? "");

  return (
    <div className="fib-app">
      <style>{CSS + HELP_CSS}</style>

      {/* The game has its own bar with a way back, so it gets the whole screen. */}
      {!navOpen && !townOpen && (
        <button className="nav-open-btn" onClick={() => setNavOpen(true)} aria-expanded="false" aria-controls="topbar">
          <Icon name="menu" size={16} /> Menu
          {!selectedCase && tierFilter != null && (
            <span className="nav-open-filter" style={{ background: TIERS[tierFilter].hex }}>{TIERS[tierFilter].name}</span>
          )}
        </button>
      )}

      <div
        id="topbar"
        className={`topbar-wrap ${barOpen ? "open" : "collapsed"}`}
        aria-hidden={!barOpen}
        {...(barOpen ? {} : { inert: "" })}
      >
        <div className="topbar-fold">
        <div className="topbar">
          <div className="brand-block">
            <div className="brand">Future Industry in a Box</div>
            <div className="tagline">We make supply chain easy to learn.</div>
          </div>
          <div className="topbar-right">
            <nav className="topnav">
              <a href="#/town" onClick={(e) => { e.preventDefault(); openTown(); }}>Play</a>
              <a href="#" onClick={(e) => { e.preventDefault(); openHelp(); }} aria-current={helpOpen ? "page" : undefined}>Help</a>
              <span className="help-wrap">
                <a href={MOODLE_URL} target="_blank" rel="noopener noreferrer" aria-describedby="about-hi-tip">About us</a>
                <span className="wip-tip tip-green" id="about-hi-tip" role="tooltip">
                  <span className="wip-emoji" aria-hidden="true">👋</span>
                  <strong>Come say hi on Moodle!</strong>
                </span>
              </span>
            </nav>
            {!selectedCase && (
              <button
                className="view-toggle"
                onClick={() => setView((v) => (v === "chart" ? "logbook" : "chart"))}
                aria-pressed={view === "logbook"}
              >
                {view === "chart" ? "Logbook" : "Sea chart"}
              </button>
            )}
            <div className="case-count">{CASES.length} cases</div>
            <button className="nav-hide-btn" onClick={() => setNavOpen(false)} aria-expanded="true" aria-controls="topbar">
              <Icon name="chevronUp" size={15} /> Hide
            </button>
          </div>
        </div>

        {!selectedCase && !helpOpen && (
          <>
            <div className="filterbar">
              <span className="filterbar-label">Difficulty</span>
              <button className={`pill ${tierFilter == null ? "active" : ""}`} onClick={() => setTierFilter(null)}>All levels</button>
              {TIERS.map((t, i) => (
                <button
                  key={t.name}
                  className={`pill ${tierFilter === i ? "active" : ""}`}
                  style={tierFilter === i ? { background: t.hex, borderColor: t.hex, color: "#0E2A3B" } : undefined}
                  onClick={() => setTierFilter(tierFilter === i ? null : i)}
                >
                  <span className="pill-sig" style={{ color: tierFilter === i ? "#0E2A3B" : t.hex }}>
                    {[0, 1, 2, 3].map((b) => <i key={b} className={b <= i ? "on" : ""} style={{ height: 3 + b * 3 }} />)}
                  </span>
                  {t.name}
                </button>
              ))}
            </div>
          </>
        )}
        </div>
      </div>

      <main className="main-stage">
        {/* The sea chart stays mounted (just hidden) while a case is open, so
            going back is instant instead of redrawing the whole map. */}
        {view === "chart" && <SeaChart cases={CASES} visibleIds={visibleIds} onOpen={openCase} hidden={!!selectedCase || helpOpen || townOpen} />}
        {townOpen ? (
          <Suspense fallback={<p className="town-loading">Building the town…</p>}>
            <TownPage page={townPage} go={openTown} onBack={backToGrid} onOpenCase={openCase} />
          </Suspense>
        ) : helpOpen ? (
          <HelpPage onBack={closeHelp} />
        ) : selectedCase ? (
          <CaseDetail
            key={selectedCase.id}
            c={selectedCase}
            onBack={backToGrid}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onOpenCase={openCase}
            onOpenHelp={openHelp}
          />
        ) : view === "chart" ? (
          <>
            <button className="town-btn" onClick={() => openTown()}>
              <Icon name="play" size={16} /> Play Chain Town
            </button>
            {mapFactMin ? (
              <button className="fact-pill" onClick={() => setMapFactMin(false)} aria-label="Show a supply chain fact">
                <Icon name="bulb" size={15} /> Did you know?
              </button>
            ) : (
              <FactCard variant="float" onOpen={openCase} onClose={() => setMapFactMin(true)} />
            )}
          </>
        ) : (
          <Logbook cases={CASES} visibleIds={visibleIds} onOpen={openCase}>
            <FactCard variant="banner" onOpen={openCase} />
          </Logbook>
        )}
      </main>
    </div>
  );
}

/* =====================================================================
   Styles (ported from the colorful mockup)
   ===================================================================== */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Atkinson+Hyperlegible:wght@400;700&family=JetBrains+Mono:wght@500;700&display=swap');

.fib-app{
  --canvas:#F8F7F3;--surface:#FFFFFF;--ink:#1D2B2E;--muted:#5C6D70;
  --hairline:#E4E2DA;--hairline-strong:#D2CFC3;
  --disruption:#E1604A;--disruption-tint:#FBEAE6;
  --improvement:#2E9587;--improvement-tint:#E7F3F1;
  --focus:#1D2B2E;--accent-yellow:#F4B740;--accent-yellow-tint:#FDF3DE;
  background:var(--canvas);color:var(--ink);height:100vh;
  display:flex;flex-direction:column;overflow:hidden;
  font-family:'Inter',sans-serif;-webkit-font-smoothing:antialiased;
}
.main-stage{flex:1;min-height:0;position:relative;overflow-y:auto;overflow-x:hidden;}
.fib-app *{box-sizing:border-box;}
.fib-app h1,.fib-app h2,.fib-app h3{font-family:'Space Grotesk',sans-serif;}
.fib-app button{font-family:inherit;}
.fib-app .muted{color:var(--muted);}

/* Top bar — dark navy/nautical, matching the sea chart below it rather than
   the light canvas palette used everywhere else in the app. One flat color
   across the whole bar (brand row + difficulty row), no dividing line. */
/* Collapsible: the wrap animates between its natural height and 0 via the
   grid-rows 1fr/0fr trick; .topbar-fold clips the content while it folds. */
.topbar-wrap{background:#0E2A3B;flex-shrink:0;display:grid;grid-template-rows:1fr;transition:grid-template-rows .3s ease;}
.topbar-wrap.collapsed{grid-template-rows:0fr;}
.topbar-fold{min-height:0;overflow:hidden;}
.fib-app{position:relative;}
.nav-open-btn{position:absolute;top:14px;right:16px;z-index:30;display:inline-flex;align-items:center;gap:8px;
  background:#0E2A3B;color:#F2F8FA;border:1.5px solid #2F6683;border-radius:999px;padding:8px 14px;
  font-size:13.5px;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(14,42,59,.3);transition:border-color .15s ease,transform .15s ease;}
.nav-open-btn:hover{border-color:#F2F8FA;transform:translateY(-1px);}
.nav-open-btn:focus-visible,.nav-hide-btn:focus-visible{outline:3px solid #FFC83D;outline-offset:2px;}
.nav-open-filter{font-size:11.5px;font-weight:700;color:#0E2A3B;border-radius:999px;padding:2px 8px;}
.nav-hide-btn{display:inline-flex;align-items:center;gap:5px;background:none;border:1.5px solid #2F6683;color:#E2F0F7;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;}
.nav-hide-btn:hover{border-color:#F2F8FA;color:#F2F8FA;}
@media (prefers-reduced-motion:reduce){.topbar-wrap{transition:none;}}
.topbar{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:36px 48px 28px;max-width:1280px;margin:0 auto;}
.brand-block{display:flex;flex-direction:column;gap:4px;}
.brand{font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:22px;font-weight:800;letter-spacing:-0.01em;color:#F2F8FA;}
.tagline{font-size:13px;color:#9DC0D4;}
.topbar-right{display:flex;align-items:center;gap:22px;}
.topnav{display:flex;align-items:center;gap:18px;}
.topnav a{font-size:13.5px;color:#E2F0F7;text-decoration:none;font-weight:500;padding-bottom:2px;border-bottom:1.5px solid transparent;transition:border-color .15s ease;}
.topnav a:hover,.topnav a[aria-current]{border-bottom-color:#E2F0F7;}
.case-count{font-size:13px;color:#9DC0D4;}
.view-toggle{font-size:13px;font-weight:600;color:#E2F0F7;background:#173C52;border:1.5px solid #2F6683;border-radius:100px;padding:6px 14px;cursor:pointer;transition:border-color .15s ease,background .15s ease,color .15s ease;}
.view-toggle:hover{border-color:#F2F8FA;color:#F2F8FA;}
.view-toggle[aria-pressed="true"]{background:#FFC83D;color:#0E2A3B;border-color:#FFC83D;}

/* Logbook */
.lb-wrap{max-width:1280px;margin:0 auto;padding:28px 48px 80px;display:flex;flex-direction:column;gap:32px;}
.lb-tier-head{display:flex;align-items:center;gap:10px;margin-bottom:12px;}
.lb-tier-head h2{font-size:18px;}
.lb-count{font-size:13px;color:var(--muted);margin-left:2px;}
.lb-sig{display:inline-flex;align-items:flex-end;gap:1.5px;height:9px;}
.lb-sig i{display:block;width:3px;border-radius:.8px;background:currentColor;opacity:.28;}
.lb-sig i.on{opacity:1;}
.lb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;}
.lb-card{background:var(--surface);border:1.5px solid var(--hairline);border-radius:14px;padding:14px 16px;text-align:left;display:flex;flex-direction:column;gap:8px;cursor:pointer;transition:transform .15s ease,border-color .15s ease;color:var(--ink);}
.lb-card:hover{transform:translateY(-2px);border-color:var(--ink);}
.lb-card.dim{opacity:.35;}
.lb-top{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted);}
.lb-top .lb-disrupt{color:#B8452F;font-weight:600;}
.lb-top .lb-improve{color:#1F6E63;font-weight:600;}
.lb-card b{font-family:'Space Grotesk',sans-serif;font-size:14.5px;line-height:1.35;font-weight:600;}

/* "Still hatching" tooltip on Help. Opens just below the link (the top bar has
   too little headroom above it), layered over everything on the page. */
.help-wrap{position:relative;display:inline-flex;}
.ai-note{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--muted);margin:-6px 0 12px;}
.link-btn{background:none;border:none;padding:0;font:inherit;font-weight:700;color:#1D6FA5;text-decoration:underline;text-underline-offset:2px;cursor:pointer;}
.wip-tip{position:absolute;top:calc(100% + 12px);left:50%;z-index:100;
  width:max-content;max-width:230px;transform:translate(-50%,4px);
  display:block;text-align:center;font-size:12px;line-height:1.5;color:var(--ink);font-weight:400;
  background:#FFF9EC;border:1.5px solid #F6DFA6;border-radius:14px;padding:10px 14px 11px;
  box-shadow:0 10px 24px rgba(29,43,46,0.12);
  opacity:0;visibility:hidden;pointer-events:none;
  transition:opacity .16s ease,transform .16s ease,visibility .16s;}
.wip-tip::before{content:"";position:absolute;top:-7px;left:50%;width:12px;height:12px;
  background:#FFF9EC;border-left:1.5px solid #F6DFA6;border-top:1.5px solid #F6DFA6;
  border-radius:3px 0 0 0;transform:translateX(-50%) rotate(45deg);}
.wip-tip strong{font-family:'Space Grotesk',sans-serif;font-weight:700;color:#A2720C;}
/* Green variant for "About us" */
.wip-tip.tip-green{background:#EEF8F2;border-color:#BFE3CD;}
.wip-tip.tip-green::before{background:#EEF8F2;border-color:#BFE3CD;}
.wip-tip.tip-green strong{color:#1F6E63;}
.wip-emoji{display:block;font-size:20px;line-height:1;margin-bottom:4px;transform-origin:50% 100%;}
.help-wrap:hover .wip-tip,.help-wrap:focus-within .wip-tip{opacity:1;visibility:visible;transform:translate(-50%,0);}
.help-wrap:hover .wip-emoji,.help-wrap:focus-within .wip-emoji{animation:wipWobble .8s ease-in-out;}
@keyframes wipWobble{
  0%,100%{transform:rotate(0deg);}
  25%{transform:rotate(-10deg);}
  55%{transform:rotate(8deg);}
  80%{transform:rotate(-4deg);}
}
@media (prefers-reduced-motion:reduce){
  .help-wrap:hover .wip-emoji,.help-wrap:focus-within .wip-emoji{animation:none;}
}

/* Filter bar — same navy band as the top bar, one shade darker (matches the
   prototype's hud/legend split: a flat deck under the gradient above it). */
.filterbar{max-width:1280px;margin:0 auto;padding:14px 48px 18px;display:flex;flex-wrap:wrap;align-items:center;gap:10px;}
.pill{border:1.5px solid #2F6683;background:transparent;color:#D7E7EF;padding:7px 14px;border-radius:100px;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:border-color .15s ease,color .15s ease,background .15s ease,transform .1s ease;}
.pill:hover{border-color:#F2F8FA;color:#F2F8FA;transform:translateY(-1px);}
.pill.active{background:#F2F8FA;color:#0E2A3B;border-color:#F2F8FA;}
.pill:focus-visible{outline:2px solid #FFC83D;outline-offset:2px;}
.pill-sig{display:inline-flex;align-items:flex-end;gap:1.5px;height:9px;}
.pill-sig i{display:block;width:2.5px;border-radius:.8px;background:currentColor;opacity:.3;}
.pill-sig i.on{opacity:1;}
.filterbar-label{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#9DC0D4;margin-right:4px;}

/* Hero — sea-gradient band + white card, matching the prototype's compact
   hero. Sea colors echo the sea chart's own ocean palette (#8EDDE3 ->
   #4DB8D2 -> #2A8DB5), distinct from the navy top bar. */
.hero-sea{background:linear-gradient(180deg,#8EDDE3,#4DB8D2 70%,#2A8DB5);padding:20px 0 26px;}
.hero-inner{max-width:1180px;margin:0 auto;padding:0 48px;display:flex;flex-direction:column;gap:14px;}
.back-pill{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.78);border:none;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:700;color:#0E2A3B;cursor:pointer;}
.back-pill:hover{background:#fff;}
.hero-card{background:var(--surface);border-radius:18px;padding:18px 22px;display:flex;align-items:flex-start;gap:18px;box-shadow:0 14px 40px rgba(14,42,59,.18);}
.hero-badge{width:58px;height:58px;border-radius:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.hero-main{min-width:0;}
.hero-tags{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;}
.tag{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:6px;background:var(--canvas);color:var(--muted);display:inline-flex;align-items:center;gap:6px;}
.tag.dis{background:var(--disruption-tint);color:#B8452F;}
.tag.imp{background:var(--improvement-tint);color:#1F6E63;}
.hero-title{font-size:clamp(20px,2.6vw,28px);line-height:1.2;margin:0;letter-spacing:-0.01em;}
.hero-play{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:9px 16px;border:none;border-radius:999px;background:#FFC83D;color:#0E2A3B;font-size:14px;font-weight:600;text-align:left;cursor:pointer;}
.hero-play:hover{background:#FFD868;}
.hero-play:focus-visible{outline:3px solid #0E2A3B;outline-offset:2px;}
.hero-sub{font-size:14px;color:var(--muted);margin:6px 0 0;line-height:1.5;max-width:72ch;}


/* Detail */
.detail{max-width:1180px;margin:0 auto;padding:8px 48px 60px;}
.flow-label{font-size:12px;color:var(--muted);margin-bottom:6px;font-weight:600;}
.decision-block{background:var(--surface);border:1.5px solid var(--hairline);border-radius:12px;padding:14px 16px;}
.decision-block-title{font-weight:600;font-size:14px;margin-bottom:4px;}
.decision-block-title .dno{font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;font-size:12px;color:var(--muted);margin-right:8px;}
.decision-block p{margin:0;font-size:13.5px;line-height:1.55;color:var(--muted);}

/* Data blocks */
.rating-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px;}
.rating-chip{display:flex;flex-direction:column;gap:2px;padding:6px 10px;border-radius:8px;min-width:84px;}
.rating-chip-label{font-size:10.5px;color:var(--muted);}
.rating-chip-value{font-size:12.5px;font-weight:600;}
.best-when{font-size:12.5px;color:var(--muted);font-style:italic;margin-top:14px;border-top:1px solid var(--hairline);padding-top:10px;}
.impact-wrap{overflow-x:auto;}
.impact-table{border-collapse:collapse;width:100%;font-size:12px;}
.impact-table th{text-align:left;padding:6px 10px;color:var(--muted);font-weight:500;border-bottom:1px solid var(--hairline);white-space:nowrap;}
.impact-table td{padding:8px 10px;border-bottom:1px solid var(--hairline);white-space:nowrap;}
.impact-table td.impact-label{color:var(--ink);}
.score-list{display:grid;gap:10px;}
.score-row{display:grid;grid-template-columns:1fr 200px 36px;align-items:center;gap:12px;}
.score-name{font-size:13px;}
.score-val{font-family:'Space Grotesk',sans-serif;font-size:12.5px;font-weight:600;color:var(--muted);text-align:right;}
.kpi-bar-track{height:6px;border-radius:3px;background:var(--hairline);overflow:hidden;}
.kpi-bar-fill{height:100%;border-radius:3px;}
.kpi-bar-fill.down{background:linear-gradient(90deg,#E1604A,#F4B740);}
.kpi-bar-fill.up{background:linear-gradient(90deg,#2E9587,#6EE7D8);}

.step-heading{font-size:19px;font-weight:700;margin:0 0 12px;letter-spacing:-0.01em;}
.step-text{font-size:15px;line-height:1.7;margin:0;}
.step-btn{display:inline-flex;align-items:center;gap:8px;border:none;cursor:pointer;font-size:14px;font-weight:600;padding:11px 22px;border-radius:100px;transition:transform .1s ease,background .15s ease;}
.step-btn.primary{background:var(--ink);color:#fff;}
.step-btn.primary:hover{background:#33474C;transform:translateY(-1px);}
.step-btn.ghost{background:none;color:var(--muted);}
.step-btn.ghost:hover{color:var(--ink);}
.step-btn:disabled{opacity:0.35;cursor:default;transform:none;}

/* Comic reader
   The reader breaks out of the 820px prose column: artwork with lettering in it
   needs every pixel it can get, and a panel confined to body-copy width is
   exactly the problem this replaces. --stageh is the height the artwork may
   occupy inline; the full-screen overlay below is its own world. */
.comic-reader{--stageh:78vh;scroll-margin-top:20px;width:100%;}

.comic-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;min-height:34px;}
.comic-position{display:flex;align-items:baseline;gap:6px;font-size:13px;color:var(--muted);}
.comic-position strong{font-family:'Space Grotesk',sans-serif;font-size:15px;color:var(--ink);font-weight:700;}
.comic-pagetag{margin-left:8px;padding:3px 10px;border-radius:100px;background:var(--surface);border:1px solid var(--hairline-strong);font-size:11.5px;}
.comic-tools{display:flex;gap:8px;flex-wrap:wrap;}
.comic-tool{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;color:var(--muted);
  background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:100px;padding:7px 14px;cursor:pointer;
  transition:border-color .15s ease,color .15s ease,background .15s ease;}
.comic-tool:hover{border-color:var(--ink);color:var(--ink);}
.comic-tool.on{background:var(--ink);border-color:var(--ink);color:#fff;}
.comic-tool:focus-visible{outline:2px solid var(--focus);outline-offset:2px;}

.comic-stage{display:flex;align-items:center;justify-content:center;background:#EFEDE6;border:1px solid var(--hairline-strong);
  border-radius:14px;padding:clamp(10px,2vw,22px);min-height:320px;}

/* The inline panel is a button — the whole thing is the hit target for the overlay.
   width:100% matters: .comic-frame sizes itself with min(100%, ...), and a
   shrink-to-fit parent would leave that percentage with nothing definite to
   resolve against, collapsing the panel to a few pixels. */
.comic-open{background:none;border:none;padding:0;cursor:zoom-in;display:flex;
  align-items:center;justify-content:center;width:100%;border-radius:8px;}
.comic-open:focus-visible{outline:3px solid var(--focus);outline-offset:4px;}
.comic-open:hover .comic-open-badge{opacity:1;transform:translateY(0);}
.comic-open:hover .comic-frame{box-shadow:0 12px 34px rgba(29,43,46,0.22);}
/* width:min(100%, stage-height x aspect) is the fit-inside-the-box rule — the
   panel grows until it runs out of either height or width, never distorting. */
.comic-frame{position:relative;overflow:hidden;background:#fff;border:3px solid var(--ink);border-radius:6px;
  width:min(100%,calc(var(--stageh) * var(--a,1.5)));height:auto;max-height:var(--stageh);
  box-shadow:0 8px 28px rgba(29,43,46,0.14);flex-shrink:0;transition:box-shadow .18s ease;}
.comic-bitmap{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain;display:block;
  image-rendering:auto;user-select:none;}
.comic-open-badge{position:absolute;right:12px;bottom:12px;display:inline-flex;align-items:center;gap:6px;
  background:rgba(29,43,46,0.86);color:#fff;font-size:11.5px;font-weight:600;padding:6px 12px;border-radius:100px;
  opacity:0;transform:translateY(4px);transition:opacity .18s ease,transform .18s ease;pointer-events:none;}
.comic-skeleton{position:absolute;inset:0;background:linear-gradient(100deg,#F1EFE8 30%,#F8F7F3 50%,#F1EFE8 70%);
  background-size:200% 100%;animation:comicshim 1.2s ease-in-out infinite;}
@keyframes comicshim{from{background-position:180% 0;}to{background-position:-40% 0;}}
.comic-missing{text-align:center;color:var(--muted);padding:50px 20px;display:flex;flex-direction:column;align-items:center;gap:8px;}
.comic-missing p{margin:0;font-size:14px;}
.comic-missing code{font-size:11.5px;background:var(--surface);border:1px solid var(--hairline);padding:3px 8px;border-radius:5px;}

/* Full-screen overlay */
.comic-lightbox{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;
  gap:clamp(8px,2vw,28px);padding:clamp(12px,3vw,40px);animation:lbfade .16s ease-out;}
@keyframes lbfade{from{opacity:0;}to{opacity:1;}}
.comic-lb-backdrop{position:absolute;inset:0;background:rgba(16,22,24,0.94);cursor:zoom-out;}
.comic-lb-img{position:relative;max-width:calc(100vw - 190px);max-height:calc(100vh - 116px);
  object-fit:contain;display:block;background:#fff;border-radius:4px;user-select:none;
  box-shadow:0 20px 60px rgba(0,0,0,0.5);}
.comic-lb-arrow{position:relative;flex-shrink:0;width:54px;height:54px;border-radius:50%;border:none;cursor:pointer;
  background:rgba(255,255,255,0.12);color:#fff;display:flex;align-items:center;justify-content:center;
  transition:background .15s ease,transform .15s ease;}
.comic-lb-arrow:hover:not(:disabled){background:rgba(255,255,255,0.26);transform:scale(1.06);}
.comic-lb-arrow:disabled{opacity:0.22;cursor:default;}
.comic-lb-arrow:focus-visible{outline:2px solid #fff;outline-offset:3px;}
.comic-lb-exit{position:absolute;top:clamp(12px,2.4vw,26px);right:clamp(12px,2.4vw,26px);z-index:2;
  display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#fff;cursor:pointer;
  background:rgba(255,255,255,0.12);border:none;border-radius:100px;padding:9px 18px;transition:background .15s ease;}
.comic-lb-exit:hover{background:rgba(255,255,255,0.26);}
.comic-lb-exit:focus-visible{outline:2px solid #fff;outline-offset:3px;}
.comic-lb-counter{position:absolute;bottom:clamp(12px,2.4vw,26px);left:50%;transform:translateX(-50%);
  font-family:'Space Grotesk',sans-serif;font-size:12.5px;font-weight:600;color:rgba(255,255,255,0.78);
  background:rgba(255,255,255,0.10);padding:7px 16px;border-radius:100px;white-space:nowrap;}

/* Whole-page overview: the four panels of the current page, side by side */
.comic-pagegrid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;max-height:var(--stageh);overflow:auto;width:100%;
  align-content:start;padding:2px;}
.comic-thumb{border:3px solid var(--ink);border-radius:6px;overflow:hidden;background:#fff;cursor:pointer;padding:0;line-height:0;
  transition:transform .15s ease,box-shadow .15s ease;}
.comic-thumb:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(29,43,46,0.16);}
.comic-thumb.active{outline:3px solid var(--accent-yellow);outline-offset:2px;}
.comic-thumb:focus-visible{outline:3px solid var(--focus);outline-offset:2px;}
.comic-thumb img{width:100%;height:auto;display:block;}

.comic-nav-row{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:18px;}
.comic-dots{display:flex;gap:5px;flex-wrap:wrap;justify-content:center;}
.comic-dot{width:10px;height:10px;border-radius:50%;background:var(--hairline-strong);border:none;padding:0;cursor:pointer;transition:background .15s ease,transform .15s ease;}
.comic-dot:hover{transform:scale(1.25);}
.comic-dot.active{background:var(--ink);transform:scale(1.25);}
.comic-dot.page-break{margin-left:14px;position:relative;}
.comic-dot.page-break::before{content:"";position:absolute;left:-8px;top:-1px;width:1px;height:12px;background:var(--hairline-strong);}
.comic-hint{font-size:11.5px;color:var(--muted);margin-top:14px;text-align:center;}
.placeholder-note{font-size:11.5px;color:var(--muted);font-style:italic;margin-top:16px;text-align:center;}

/* Caption-card fallback for cases with no artwork yet */
.comic-placeholder{border:3px solid var(--ink);border-radius:8px;width:100%;max-width:820px;min-height:340px;position:relative;
  overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;background:#fff;}
.comic-placeholder-bg{position:absolute;inset:0;background-image:radial-gradient(circle,var(--dot-color,var(--muted)) 1.6px,transparent 1.7px);background-size:16px 16px;opacity:0.28;}
.comic-placeholder-scene{position:relative;flex:1;display:flex;align-items:center;justify-content:center;min-height:190px;}
.comic-placeholder-caption{position:relative;background:var(--ink);color:#fff;padding:16px 20px;}
.comic-caption-label{display:inline-block;background:var(--accent-yellow);color:var(--ink);font-family:'Space Grotesk',sans-serif;font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:4px;margin-bottom:8px;}
.comic-placeholder-caption p{margin:0;font-size:14.5px;line-height:1.55;font-weight:500;}

/* Voyage page: sticky section nav + always-on sections (replaces the old
   chooser -> single-mode -> complete flow). */
.secbar{position:sticky;top:0;z-index:10;background:rgba(247,248,244,.95);backdrop-filter:blur(6px);border-bottom:1px solid var(--hairline);}
.secbar-inner{max-width:1180px;margin:0 auto;display:flex;gap:4px;overflow-x:auto;padding:8px 48px;scrollbar-width:none;}
.secbar-inner::-webkit-scrollbar{display:none;}
.seclink{white-space:nowrap;background:none;border:none;font-size:13.5px;font-weight:700;color:var(--muted);padding:7px 12px;border-radius:999px;display:inline-flex;gap:6px;align-items:center;cursor:pointer;}
.seclink:hover{color:var(--ink);background:var(--surface);}
.seclink.current{background:var(--ink);color:#fff;}
.voyage-sections{display:flex;flex-direction:column;}
.voyage-section{padding-top:34px;scroll-margin-top:56px;}
.decision-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;margin-top:10px;}


/* ---- Voyage page sections (prototype styles) ---- */
.sec-head h2{font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:24px;font-weight:800;margin:0;letter-spacing:-0.015em;}
.sec-head .intro{font-size:14.5px;color:var(--muted);line-height:1.55;max-width:70ch;margin:6px 0 16px;}
.sec-head:not(:has(.intro)) h2{margin-bottom:16px;}
.missing{border:1.5px dashed var(--hairline-strong);border-radius:14px;padding:18px;color:var(--muted);font-size:14px;line-height:1.5;background:var(--surface);}
.step-btn.line{background:var(--surface);border:1.5px solid var(--hairline-strong);color:var(--ink);}
.step-btn.line:hover{border-color:var(--ink);}

/* Impact tiles */
.impact-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;}
.stat-tile{--tone:var(--disruption);--tone-tint:var(--disruption-tint);--tone-ink:#A63A25;
  background:var(--surface);border:1.5px solid var(--hairline);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden;}
.stat-tile::before{content:"";position:absolute;inset:0 0 auto 0;height:5px;background:var(--tone);}
.stat-tile.lift{--tone:var(--improvement);--tone-tint:var(--improvement-tint);--tone-ink:#126B5D;}
.stat-tile.info{--tone:#4FA8F0;--tone-tint:#E1F0FC;--tone-ink:#215D8C;}
.stat-tile.big{background:linear-gradient(160deg,var(--tone-tint),var(--surface) 70%);border-color:var(--tone);}
.stat-ico{width:30px;height:30px;border-radius:9px;background:var(--tone-tint);color:var(--tone-ink);display:flex;align-items:center;justify-content:center;}
.stat-v{font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:clamp(28px,3.4vw,40px);line-height:1;letter-spacing:-0.02em;color:var(--tone-ink);font-variant-numeric:tabular-nums;}
.stat-l{font-size:13.5px;line-height:1.35;color:var(--ink);}
.cmp{display:flex;flex-direction:column;gap:5px;margin-top:4px;}
.cmp-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:11px;color:var(--muted);}
.cmp-row b{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;color:var(--ink);}
.cmp-track{height:8px;border-radius:4px;background:#E7ECE8;overflow:hidden;}
.cmp-track i{display:block;height:100%;background:#A9B8B4;border-radius:4px;}
.cmp-row.now .cmp-track i{background:var(--tone);}
@media (max-width:980px){.impact-grid{grid-template-columns:repeat(2,minmax(0,1fr));}}
@media (max-width:640px){.impact-grid{gap:8px;}.stat-tile{padding:12px;}}

/* Your call — multiple choice */
.predict{background:linear-gradient(160deg,#FFF3CF,var(--surface) 58%);border:1.5px solid var(--hairline);border-radius:18px;padding:22px;}
.opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;}
.opt{border:2px solid var(--hairline-strong);background:var(--surface);border-radius:12px;padding:13px 14px;text-align:left;font-size:14px;line-height:1.4;display:flex;gap:10px;align-items:flex-start;cursor:pointer;color:var(--ink);transition:border-color .15s ease,transform .15s ease;}
.opt:hover:not(:disabled){border-color:var(--ink);transform:translateY(-1px);}
.opt:disabled{cursor:default;}
.opt:focus-visible{outline:3px solid #FFC83D;outline-offset:2px;}
.opt .dno{font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;font-size:12px;color:var(--muted);min-width:26px;padding-top:1px;}
.opt .otitle{flex:1;min-width:0;}
.opt .osc{font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;font-size:12.5px;}
.opt.right{border-color:var(--improvement);background:var(--improvement-tint);}
.opt.wrong{border-color:var(--disruption);background:var(--disruption-tint);}
.opt.shake{animation:optShake .32s ease;}
@keyframes optShake{20%{transform:translateX(-6px)}50%{transform:translateX(6px)}80%{transform:translateX(-3px)}}
.reveal{margin-top:16px;padding:14px 16px;border-radius:12px;background:var(--surface);border:1.5px solid var(--hairline);font-size:14px;line-height:1.55;}
.reveal-actions{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;}

/* The route — flow diagram */
.flow-card{background:var(--surface);border:1.5px solid var(--hairline);border-radius:20px;padding:20px 22px 18px;}
.flow-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;}
.moment-pill{font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:17px;padding:8px 16px;border-radius:999px;background:#FBF0D9;color:var(--ink);transition:background .3s;}
.moment-pill.hit{background:var(--disruption-tint);color:#A63A25;}
.moment-pill.lift{background:var(--improvement-tint);color:#126B5D;}
.flow-legend{display:flex;gap:16px;font-size:13px;color:var(--muted);flex-wrap:wrap;}
.flow-legend span{display:inline-flex;align-items:center;gap:7px;}
.lk{width:22px;height:4px;display:inline-block;background-repeat:repeat-x;}
.lk.flow{background-image:radial-gradient(circle,#2F8F7E 1.8px,transparent 2.2px);background-size:6px 4px;}
.lk.thin{background-image:radial-gradient(circle,#E3A93B 1.8px,transparent 2.2px);background-size:6px 4px;}
.lk.cut{background-image:linear-gradient(90deg,var(--disruption) 0 5px,transparent 5px 8px);background-size:8px 2px;background-position:0 1px;}
.lk.boost{background-image:radial-gradient(circle,var(--improvement) 2.2px,transparent 2.6px);background-size:5px 4px;}
.flow-scroll{overflow-x:auto;margin:18px -4px 6px;padding:0 4px;}
.flow-stage{position:relative;margin:0 auto;}
.flow-svg{position:absolute;inset:0;overflow:visible;}
.rail{fill:none;stroke:#CFE5E0;stroke-width:2.2;transition:stroke .4s;}
.rail.thin{stroke:#F5DFB1;}.rail.cut{stroke:transparent;}.rail.boost{stroke:#BFE8DD;}
.beads{fill:none;stroke:#2F8F7E;stroke-width:5;stroke-linecap:round;stroke-dasharray:0 13;animation:beads 1.6s linear infinite;transition:stroke .4s;}
.beads.thin{stroke:#E3A93B;stroke-dasharray:0 26;animation-duration:3.6s;}
.beads.cut{stroke:var(--disruption);stroke-width:2.2;stroke-linecap:butt;stroke-dasharray:7 6;animation:none;}
.beads.boost{stroke:var(--improvement);stroke-width:5.5;stroke-dasharray:0 10;animation-duration:.7s;}
@keyframes beads{to{stroke-dashoffset:-26}}
.fnode{position:absolute;background:var(--surface);border:2px solid #D9DCD0;border-radius:12px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:2px;padding:6px 10px;cursor:pointer;color:var(--ink);transition:border-color .3s var(--d,0s),background .3s var(--d,0s),transform .15s,box-shadow .2s;}
.fnode b{transition:color .3s var(--d,0s);font-family:'Bricolage Grotesque',sans-serif;font-size:14.5px;line-height:1.15;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
.fnode span{font-size:12px;color:var(--muted);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fnode:hover{transform:translateY(-2px);}
.fnode:focus-visible{outline:3px solid #FFC83D;outline-offset:2px;}
.fnode.sel{border-color:var(--ink);border-width:2.5px;box-shadow:0 4px 14px rgba(14,42,59,.12);}
.fnode.down{border-color:var(--disruption);background:var(--disruption-tint);}
.fnode.down b{color:#A63A25;}
.fnode.strain{border-color:#E3A93B;background:#FDF4E1;}
.fnode.up{border-color:var(--improvement);background:var(--improvement-tint);}
.fnode.down::before{content:"";position:absolute;inset:-6px;border-radius:15px;border:2px solid var(--disruption);opacity:0;animation:fpulse 1.8s ease-out infinite;animation-delay:var(--d,0s);}
@keyframes fpulse{0%{transform:scale(.96);opacity:.6}100%{transform:scale(1.06);opacity:0}}
.timeline{display:flex;align-items:center;gap:14px;margin-top:8px;}
.tl-nav{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;height:40px;min-width:40px;justify-content:center;border-radius:999px;border:1.5px solid var(--hairline-strong);background:var(--surface);color:var(--ink);font-size:14px;font-weight:700;cursor:pointer;padding:0 12px;}
.tl-nav.next{background:var(--ink);border-color:var(--ink);color:#fff;padding:0 18px;}
.tl-nav:disabled{opacity:.35;cursor:default;}
.tl-nav:not(:disabled):hover{transform:translateY(-1px);}
.tl-nav:focus-visible,.tl-step:focus-visible,.spread-stop:focus-visible{outline:3px solid #FFC83D;outline-offset:2px;}
.flow-step-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.flow-count{font-size:13px;font-weight:700;color:var(--muted);}
.moment-body{margin-top:12px;min-height:44px;}
.moment-body .moment-text{margin-top:0;}
.fnode.lit{animation:nodeLit .55s ease-out backwards;}
@keyframes nodeLit{0%{transform:scale(1)}40%{transform:scale(1.07)}100%{transform:scale(1)}}
.spread-order{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;color:var(--muted);}
.spread-label{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-right:4px;}
.spread-group{display:inline-flex;flex-wrap:wrap;gap:4px;animation:factSwap .35s ease-out backwards;}
.spread-stop{border:1.5px solid var(--hairline-strong);background:var(--surface);border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:600;color:var(--ink);cursor:pointer;}
.spread-stop.down{border-color:var(--disruption);background:var(--disruption-tint);color:#A63A25;}
.spread-stop.strain{border-color:#E3A93B;background:#FDF4E1;color:#7A5400;}
.flow-response{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:6px;}
.flow-response .dno{font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;font-size:12px;color:var(--muted);}
.flow-response b{font-family:'Bricolage Grotesque',sans-serif;font-size:17px;}
.flow-response-score{font-size:12.5px;font-weight:700;color:#126B5D;background:var(--improvement-tint);padding:2px 8px;border-radius:999px;}
.flow-locked{background:#FFF6DC;border:1.5px dashed #E8B730;border-radius:14px;padding:14px 16px;}
.flow-locked p{margin:0;font-size:14px;line-height:1.5;}
.tl-track{flex:1;display:flex;position:relative;min-width:0;}
.tl-track::before{content:"";position:absolute;left:8px;right:8px;top:8px;height:3px;background:#E7ECE8;border-radius:2px;}
.tl-step{flex:1;background:none;border:none;padding:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px;position:relative;text-align:left;min-width:0;cursor:pointer;}
.tl-step:last-child{align-items:flex-end;text-align:right;}
.tl-step:not(:first-child):not(:last-child){align-items:center;text-align:center;}
.tl-dot{width:19px;height:19px;border-radius:50%;background:var(--surface);border:3px solid var(--hairline-strong);position:relative;z-index:1;transition:all .25s;}
.tl-step.past .tl-dot{border-color:var(--muted);background:var(--muted);}
.tl-step.on .tl-dot{border-color:var(--ink);background:#FFC83D;transform:scale(1.2);}
.tl-step.on.hit .tl-dot{background:var(--disruption);border-color:#A63A25;}
.tl-step.on.lift .tl-dot{background:var(--improvement);border-color:#126B5D;}
.tl-label{font-size:12.5px;font-weight:700;color:var(--muted);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.tl-step.on .tl-label{color:var(--ink);}
.moment-text{font-size:14px;line-height:1.5;color:var(--ink);margin:12px 0 0;min-height:21px;max-width:80ch;}
.flow-detail{border-top:1px solid #E7ECE8;margin-top:16px;padding-top:14px;font-size:15px;}
.flow-detail b{font-family:'Bricolage Grotesque',sans-serif;font-size:18px;}
.fd-state{color:var(--muted);font-size:15px;}
.fd-state.down{color:#A63A25;}.fd-state.strain{color:#9A6A10;}.fd-state.up{color:#126B5D;}
.flow-detail p{margin:6px 0 0;line-height:1.55;max-width:80ch;font-size:14px;}
@media (max-width:640px){.fnode.small{padding:4px 6px;}.fnode.small b{font-size:12.5px;}.fnode.small span{font-size:10.5px;}.flow-card{padding:16px;}.moment-pill{font-size:15px;}.tl-label{font-size:11px;white-space:normal;}}
@media (prefers-reduced-motion:reduce){.beads,.fnode.down::before,.opt.shake,.fnode.lit,.spread-group{animation:none;}}

/* Case file — folds */
.files{display:flex;flex-direction:column;gap:8px;}
details.file{background:var(--surface);border:1.5px solid var(--hairline);border-radius:14px;}
details.file summary{cursor:pointer;padding:14px 16px;font-weight:700;font-family:'Bricolage Grotesque',sans-serif;font-size:15px;}
.file-body{padding:0 16px 16px;}
.file-text{font-size:14px;line-height:1.6;margin:0;}
.story{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;}
.story-card{border:1.5px solid var(--hairline);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:8px;}
.story-label{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);}
.story-text{font-size:14px;line-height:1.6;}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;}
.kpi{border:1.5px solid #E7ECE8;border-radius:10px;padding:10px 12px;}
.kpi b{display:block;font-size:12.5px;margin-bottom:3px;}
.kpi span{font-size:12.5px;color:var(--muted);line-height:1.45;}
/* "Did you know?" fact cards */
.fact{font-family:'Inter',sans-serif;color:var(--ink);}
.fact-head{display:flex;align-items:center;gap:8px;margin-bottom:8px;}
.fact-badge{display:inline-flex;align-items:center;gap:6px;background:#FFF1C7;color:#7A5400;font-size:11.5px;font-weight:700;letter-spacing:.02em;padding:4px 10px;border-radius:999px;}
.fact-btn{margin-left:auto;background:none;border:1.5px solid var(--hairline-strong);color:var(--muted);border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;}
.fact-btn:hover{border-color:var(--ink);color:var(--ink);}
.fact-btn.fact-icon-btn{margin-left:0;padding:3px 6px;min-width:26px;justify-content:center;}
.fact-body{animation:factSwap .35s ease-out;}
@keyframes factSwap{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.fact-timer{height:3px;margin-top:12px;border-radius:999px;background:rgba(232,183,48,.22);overflow:hidden;}
.fact-timer i{display:block;height:100%;width:100%;background:#E8B730;border-radius:inherit;transform-origin:left center;transform:scaleX(0);animation-name:factTimer;animation-timing-function:linear;animation-fill-mode:forwards;}
.fact.is-paused .fact-timer i{background:#C9B27A;}
@keyframes factTimer{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.fact-btn:focus-visible,.fact-link:focus-visible{outline:3px solid #FFC83D;outline-offset:2px;}
.fact-text{margin:0;font-size:14.5px;line-height:1.5;font-weight:500;}
.fact-concept{margin:8px 0 0;font-size:12.5px;line-height:1.45;color:var(--muted);}
.fact-concept-label{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#126B5D;background:var(--improvement-tint);padding:2px 6px;border-radius:4px;margin-right:2px;}
.fact-concept b{color:var(--ink);}
.fact-links{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;font-size:12px;color:var(--muted);font-weight:600;}
.fact-link{display:inline-flex;align-items:center;gap:5px;background:var(--canvas);border:1.5px solid var(--hairline);border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600;color:var(--ink);cursor:pointer;}
.fact-link:hover{border-color:var(--ink);}
.fact-float{position:absolute;left:16px;bottom:16px;z-index:20;width:min(360px,calc(100% - 32px));background:#FFFFFF;border-radius:16px;padding:14px 16px;box-shadow:0 12px 34px rgba(14,42,59,.28);animation:factIn .4s ease-out;}
.fact-banner,.fact-inline{background:linear-gradient(160deg,#FFF6DC,#FFFFFF 60%);border:1.5px solid var(--hairline);border-radius:16px;padding:16px 18px;}
.fact-plain{margin-top:14px;padding-top:14px;border-top:1px dashed var(--hairline-strong);}
.detail-fact{padding-top:34px;padding-bottom:0;}
.fact-pill{position:absolute;left:16px;bottom:16px;z-index:20;display:inline-flex;align-items:center;gap:7px;background:#FFF1C7;color:#7A5400;border:none;border-radius:999px;padding:9px 14px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(14,42,59,.3);transition:transform .15s ease;}
.fact-pill:hover{transform:translateY(-1px);}
.town-btn{position:absolute;right:16px;bottom:16px;z-index:20;display:inline-flex;align-items:center;gap:9px;background:#FFC83D;color:#0E2A3B;border:none;border-radius:999px;padding:14px 22px;font-size:16px;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(14,42,59,.35);transition:transform .15s ease,background .15s ease;}
.town-btn:hover{transform:translateY(-2px);background:#FFD868;}
.town-btn:focus-visible{outline:3px solid #FFFFFF;outline-offset:3px;}
.town-loading{position:absolute;inset:0;display:grid;place-items:center;margin:0;background:#BFE9EC;font-size:18px;font-weight:600;}
.fact-pill:focus-visible{outline:3px solid #0E2A3B;outline-offset:2px;}
@keyframes factIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.fact-float,.fact-body{animation:none;}}
/* Bottom case nav */
.detail-nav{max-width:1180px;margin:40px auto 0;padding:24px 48px 100px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--hairline);}
.nav-btn{display:flex;align-items:center;gap:8px;background:none;border:none;cursor:pointer;color:var(--ink);font-size:13.5px;font-weight:500;padding:8px;}
.nav-btn:hover{color:var(--muted);}
.nav-btn.next{margin-left:auto;}

@media (max-width:640px){
  .topbar,.filterbar,.grid,.detail,.detail-nav,.hero-inner,.secbar-inner{padding-left:16px;padding-right:16px;}
  .topbar{flex-direction:column;}
  .wip-tip{left:-6px;transform:translateY(4px);}
  .help-wrap:hover .wip-tip,.help-wrap:focus-within .wip-tip{transform:translateY(0);}
  .wip-tip::before{left:18px;}
  .score-row{grid-template-columns:1fr 90px 32px;}
  .comic-reader{--stageh:66vh;}
  .comic-stage{padding:8px;border-radius:0;border-left:none;border-right:none;}
  .comic-nav-row{flex-wrap:wrap;justify-content:center;}
  .comic-lb-img{max-width:calc(100vw - 24px);max-height:calc(100vh - 168px);}
  .comic-lb-arrow{position:fixed;bottom:18px;width:48px;height:48px;background:rgba(255,255,255,0.18);}
  .comic-lb-arrow.prev{left:22px;}
  .comic-lb-arrow.next{right:22px;}
  .comic-lb-counter{bottom:34px;}
  .comic-nav-row .comic-dots{order:3;width:100%;margin-top:10px;}
  .comic-toolbar{justify-content:center;}
}
  `;
