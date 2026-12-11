import React, { useState, useMemo, useEffect, useRef } from "react";
import { CASES, TIERS, overallKey, isImprovement, natureLabel } from "./data/model.js";
import { industryStyle, industriesOf } from "./data/industries.js";
import Icon from "./components/Icon.jsx";
import SeaChart from "./components/SeaChart.jsx";
import NetworkView from "./components/NetworkView.jsx";
import Browse from "./components/Browse.jsx";
import TopBar from "./components/TopBar.jsx";
import IndustryBoard from "./components/IndustryBoard.jsx";
import IndustryPage from "./components/IndustryPage.jsx";
import GameView from "./components/GameView.jsx";
import { hookOf } from "./components/CaseCard.jsx";
import { TOKENS } from "./styles/tokens.js";
import { useRoute, go, buildHash, withParams } from "./lib/route.js";
import { readFilters, filterParams, applyFilters, hasFilters } from "./lib/filter.js";
import { IMPACT } from "./data/impact.js";
import { buildFlow, flowState, STATE_TXT } from "./data/flow.js";

/* =====================================================================
   Future Industry in a Box — Case Library
   UX follows dashboard-ui-mockup-colorful.html:
   grid → mode chooser → guided walkthrough / comic reader → completion.
   Data model (cases.json) is unchanged; this file only maps it to the new UX.
   Icon, industry taxonomy and the CASES/tier data model have moved into
   src/components and src/data — see CLAUDE.md's UI-rework phase plan.
   ===================================================================== */

/* The page itself no longer scrolls (the app is a fixed-height shell) —
   .main-stage is the actual scrolling element now, so this replaces the old
   scrollStageTop() calls used when switching cases/modes. */
function scrollStageTop() {
  document.querySelector(".main-stage")?.scrollTo({ top: 0 });
}

/* ---------------- Data helpers ---------------- */
function narrativeOf(c) {
  return (isImprovement(c) ? c.improvement : c.disruption) || [];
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
    case "good": return { fg: "var(--improvement-ink)", bg: "var(--improvement-tint)" };
    case "bad": return { fg: "var(--disruption-ink)", bg: "var(--disruption-tint)" };
    case "warn": return { fg: "var(--strain-ink)", bg: "var(--strain-tint)" };
    default: return { fg: "var(--muted)", bg: "var(--surface-3)" };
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
    panels.push({ title: "How it ended", caption: `Best-rated option: ${best.label} — ${best[overallKey(best)].toFixed(1)} / 5` });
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
   joined by curved links with running beads. A three-step timeline
   (business as usual → trigger → effect, or problem → solution → results)
   recolours stops and links; tapping a stop shows its one-line description
   underneath. Layout/state logic lives in src/data/flow.js. */
const FLOW_TICK_MS = 2200;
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

function RouteFlow({ c }) {
  const f = useMemo(() => buildFlow(c), [c]);
  const [moment, setMoment] = useState(0);
  const [sel, setSel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const scrollRef = useRef(null);
  const avail = Math.max(0, useWidth(scrollRef) - 8); // minus .flow-scroll's 4px side padding
  const last = f.moments.length - 1;

  // Auto-advance one moment per tick while playing, stopping on the last.
  useEffect(() => {
    if (!playing) return;
    if (moment >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setMoment((m) => Math.min(m + 1, last)), FLOW_TICK_MS);
    return () => clearTimeout(t);
  }, [playing, moment, last]);

  if (!f.nodes.length) return <div className="missing">No flow nodes in the workbook for this case yet.</div>;

  const m = f.moments[moment];
  const S = flowState(f, m);
  const L = flowLayout(f, avail || 900);
  const selNode = f.nodes[sel] || f.nodes[0];
  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (moment >= last) setMoment(0);
    setPlaying(true);
  };

  return (
    <div className="flow-card">
      <div className="flow-top">
        <span className={`moment-pill ${m.tone}`}>{m.label}</span>
        <div className="flow-legend">
          <span><i className="lk flow" />flowing</span>
          <span><i className="lk thin" />thinning</span>
          {isImprovement(c) ? <span><i className="lk boost" />faster</span> : <span><i className="lk cut" />cut</span>}
        </div>
      </div>

      <div className="flow-scroll" ref={scrollRef}>
        <div className="flow-stage" style={{ width: L.W, height: L.H }}>
          <svg className="flow-svg" width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} aria-hidden="true">
            {L.paths.map((d, k) => (
              <React.Fragment key={k}>
                <path className={`rail ${S.es[k]}`} d={d} />
                <path className={`beads ${S.es[k]}`} d={d} />
              </React.Fragment>
            ))}
          </svg>
          {f.nodes.map((r, i) => (
            <button
              key={i}
              className={`fnode ${S.ns[i]}${sel === i ? " sel" : ""}${L.vertical ? " small" : ""}`}
              style={{ left: L.pos[i].x, top: L.pos[i].y, width: L.NW, height: L.NH }}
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
        <button className="play" onClick={togglePlay} aria-label={playing ? "Pause" : "Play the timeline"}>
          {playing ? (
            <svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" /></svg>
          )}
        </button>
        <div className="tl-track">
          {f.moments.map((x, i) => (
            <button
              key={i}
              className={`tl-step ${x.tone}${i === moment ? " on" : ""}${i < moment ? " past" : ""}`}
              onClick={() => { setPlaying(false); setMoment(i); }}
            >
              <span className="tl-dot" />
              <span className="tl-label">{x.label}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="moment-text">{m.text}</p>

      <div className="flow-detail">
        <b>{selNode.title}</b>{" "}
        <span className={`fd-state ${S.ns[sel]}`}>· {STATE_TXT[S.ns[sel]]}</span>
        {selNode.desc && <p>{selNode.desc}</p>}
      </div>
    </div>
  );
}

/* "Your call": a multiple-choice quiz, matching the prototype. The options
   are the company's own scored decisions (first decision block); the player
   picks the one they think scored highest. A right first guess says so; a
   wrong one marks the pick red, the winner(s) green, and offers another go. */
function YourCall({ c, onToLab }) {
  const opts = useMemo(
    () => (c.decision_blocks?.[0]?.decisions || []).filter((d) => c.scores[d.decision_no]?.overall != null),
    [c]
  );
  const [pick, setPick] = useState(null);
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState(null);

  if (opts.length < 2) return <div className="missing">Not enough scored options for a prediction here yet.</div>;

  const score = (no) => c.scores[no].overall;
  const best = Math.max(...opts.map((d) => score(d.decision_no)));
  const winners = opts.filter((d) => score(d.decision_no) === best);
  const answered = pick != null;
  const right = answered && score(pick) === best;

  const choose = (no) => {
    setPick(no);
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
                  <td key={c} style={{ color: r[c] != null ? col.fg : "var(--faint)" }}>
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
function DetailHero({ c, onBack, homeHref, indHref }) {
  const style = industryStyle(c);
  const tier = TIERS[c.tier];
  const improvement = isImprovement(c);
  return (
    <div className="hero-sea" style={{ "--isl": style.island }}>
      <div className="hero-inner">
        <div className="hero-top">
          <button className="back-pill" onClick={onBack}>
            <Icon name="arrowLeft" size={14} /> Back to all cases
          </button>
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href={homeHref}>All cases</a><span aria-hidden="true">›</span>
            <a href={indHref}>{style.name}</a><span aria-hidden="true">›</span>
            <b aria-current="page">{c.id}</b>
          </nav>
        </div>
        <div className="hero-card hud">
          <div className="hero-badge">
            <Icon name={style.icon} size={28} color={style.island} />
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
          <div className="comic-placeholder" style={{ "--dot-color": col.island }}>
            <div className="comic-placeholder-bg" />
            <div className="comic-placeholder-scene"><Icon name={col.icon} size={110} color={col.island} /></div>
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
const SECTIONS = [
  { id: "sec-comic", label: "Comic", icon: "speech" },
  { id: "sec-impact", label: "Impact", icon: "zap" },
  { id: "sec-call", label: "Your call", icon: "bulb" },
  { id: "sec-lab", label: "Decision lab", icon: "sliders" },
  { id: "sec-route", label: "The route", icon: "route" },
  { id: "sec-file", label: "Case file", icon: "file" },
];

function SectionNav({ active, onJump }) {
  return (
    <div className="secbar">
      <div className="secbar-inner">
        {SECTIONS.map((s) => (
          <button key={s.id} className={`seclink ${active === s.id ? "current" : ""}`} onClick={() => onJump(s.id)}>
            <Icon name={s.icon} size={14} /> {s.label}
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

function CaseDetail({ c, onBack, onPrev, onNext, section, onSection, homeHref, indHref }) {
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  const sectionRefs = useRef({});

  useEffect(() => {
    scrollStageTop(); setActiveSection(SECTIONS[0].id);
    // a link like #/case/FIB-007/sec-impact opens scrolled to that section
    // (again shortly after, once comic artwork above it has sized itself)
    const toSection = () => section && sectionRefs.current[section]?.scrollIntoView({ block: "start" });
    toSection();
    const t = setTimeout(toSection, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id]);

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

  const jump = (id) => { sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" }); onSection(id); };
  const setSectionRef = (id) => (el) => { sectionRefs.current[id] = el; };

  const narrative = narrativeOf(c);
  const improvement = isImprovement(c);
  const narrativeHeading = improvement ? "What they changed" : "What happened";
  const impact = IMPACT[c.id] || [];

  return (
    <>
      <DetailHero c={c} onBack={onBack} homeHref={homeHref} indHref={indHref} />

      <SectionNav active={activeSection} onJump={jump} />

      <div className="detail voyage-sections">
        <section id="sec-comic" ref={setSectionRef("sec-comic")} className="voyage-section">
          <SectionHead title="Comic" />
          <ComicMode c={c} onFinish={() => {}} />
        </section>

        <section id="sec-impact" ref={setSectionRef("sec-impact")} className="voyage-section">
          <SectionHead title={improvement ? "The payoff in numbers" : "The damage in numbers"} />
          {impact.length ? (
            <ImpactGrid items={impact} />
          ) : (
            <div className="missing">Impact figures for {c.id} aren't in src/data/impact.js yet.</div>
          )}
        </section>

        <section id="sec-call" ref={setSectionRef("sec-call")} className="voyage-section">
          <SectionHead
            title={improvement ? "Which move would you back?" : "Alarm! What do you do first?"}
            intro="Pick the move you think scored highest. First guess counts."
          />
          <YourCall c={c} onToLab={() => jump("sec-lab")} />
        </section>

        <section id="sec-lab" ref={setSectionRef("sec-lab")} className="voyage-section">
          <SectionHead title="Decision lab" intro="Every option on the table, with how it rates." />
          {(c.decision_blocks || []).map((block, i) => (
            <div key={i} style={{ marginBottom: 28 }}>
              <div className="flow-label">{blockTitle(block.source) || "Decisions"}</div>
              <div className="decision-grid">
                {block.decisions.map((d, j) => (
                  <div className="decision-block" key={j}>
                    <div className="decision-block-title"><span className="dno-pin">{d.decision_no ?? j + 1}</span>{d["Description"] || `Decision ${d.decision_no ?? j + 1}`}</div>
                    <DecisionDetail d={d} full />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section id="sec-route" ref={setSectionRef("sec-route")} className="voyage-section">
          <SectionHead
            title="Follow the flow"
            intro={`Step through time to watch ${improvement ? "the change land" : "the break spread"}. Tap a stop to see what it does.`}
          />
          <RouteFlow c={c} />
        </section>

        {/* The long-form text lives here, folded away (as in the prototype),
            so the sections above stay light. Normal KPI conditions are
            collapsed by default rather than shown on the route. */}
        <section id="sec-file" ref={setSectionRef("sec-file")} className="voyage-section">
          <SectionHead title="Case file" intro="The full write-up, for when you want the detail." />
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
const THEME_KEY = "fibTheme";
const readTheme = () => {
  try { return localStorage.getItem(THEME_KEY) === "classic" ? "classic" : "future"; } catch { return "future"; }
};

export default function App() {
  const { segments, params } = useRoute();
  // look & feel: "future" (command center) or "classic" (the original nautical theme), remembered per browser
  const [theme, setTheme] = useState(readTheme);
  const toggleTheme = () => setTheme((t) => {
    const next = t === "future" ? "classic" : "future";
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode: just don't remember */ }
    return next;
  });
  const caseId = segments[0] === "case" ? segments[1] : null;
  const section = segments[0] === "case" ? segments[2] : null;
  const indName = segments[0] === "industry" ? segments[1] : null;
  const playing = segments[0] === "play";
  const v = params.get("view");
  const view = v === "browse" || v === "map" || v === "network" ? v : "board";
  const bsort = params.get("bsort") || "";

  const f = useMemo(() => readFilters(params), [params]);
  const filtered = useMemo(() => applyFilters(CASES, f), [f]);
  const visibleIds = useMemo(() => new Set(filtered.map((c) => c.id)), [filtered]);
  const selectedCase = caseId ? CASES.find((c) => c.id === caseId) : null;
  const industries = useMemo(() => industriesOf(CASES), []);
  const group = indName ? industries.find((g) => g.name === indName) : null;
  // on an industry page the industry is fixed by the path, the other filters still apply
  const groupShown = useMemo(() => (group ? applyFilters(group.cases, { ...f, ind: null }) : []), [group, f]);

  // The list's filters ride along on case links, so Back, Prev/Next and
  // "Back to all cases" return to the same filtered list.
  const carry = filterParams(params);
  // switching view drops the Network focus; filters keep it
  const homeHref = (patch = {}) => buildHash([], withParams(carry, "view" in patch ? { focus: null, ...patch } : patch));
  const caseHref = (id, sec) => buildHash(["case", id, ...(sec ? [sec] : [])], carry);
  const industryHref = (name, patch = {}) => buildHash(["industry", name], withParams(carry, { ind: null, focus: null, ...patch }));
  // the game can be played on the current filters; on an industry page that industry is the filter
  const playHref = buildHash(["play"], withParams(carry, { view: null, focus: null, ...(indName ? { ind: indName } : {}) }));

  // Prev/next follow the current filtered list when the open case is in it.
  const navList = selectedCase && filtered.some((c) => c.id === selectedCase.id) ? filtered : CASES;
  const step = (dir) => {
    const i = navList.findIndex((c) => c.id === caseId);
    go(caseHref(navList[(i + dir + navList.length) % navList.length].id));
  };

  const openCase = (id) => go(caseHref(id));
  const backToList = () => go(homeHref());
  const onFilter = (patch) => {
    if (indName) {
      // picking another industry in the top bar moves to its page; clearing it goes home
      if ("ind" in patch && patch.ind !== indName) {
        const { ind, ...rest } = patch;
        return go(ind ? industryHref(ind, rest) : homeHref(rest));
      }
      return go(industryHref(indName, { ...patch, ind: null }), { replace: true });
    }
    go(homeHref(patch), { replace: !selectedCase });
  };
  // typing in the search box shows results in the List view (or within the open industry);
  // keystrokes replace one history entry
  const onSearch = (q) => {
    if (indName) return go(industryHref(indName, { q }), { replace: true });
    go(homeHref({ q, view: q || view === "browse" ? "browse" : null }), { replace: !selectedCase && view === "browse" });
  };
  const openIndustry = (name) => go(industryHref(name));
  // Network focus mode: entering and leaving are real navigation, so Back undoes them
  const focus = view === "network" ? params.get("focus") : null;
  const onFocus = (name) => go(homeHref({ focus: name }));

  // opening a case, an industry or switching view shows it from the top
  // (a section deep link scrolls itself, see CaseDetail)
  useEffect(() => { if (!section) scrollStageTop(); }, [caseId, view, indName, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fib-app" data-theme={theme}>
      <style>{TOKENS}{CSS}</style>

      <TopBar
        cases={CASES}
        theme={theme}
        onTheme={toggleTheme}
        industries={industries}
        shown={group ? groupShown.length : filtered.length}
        total={group ? group.cases.length : CASES.length}
        view={view}
        onHome={!caseId && !indName && !playing}
        f={group ? { ...f, ind: group.name } : f}
        hrefTo={homeHref}
        playHref={playHref}
        playing={playing}
        onSearch={onSearch}
        onFilter={onFilter}
        showFilters={!caseId && !playing}
      />

      <main className="main-stage">
        {playing ? (
          <GameView filtered={filtered} all={CASES} filtersOn={hasFilters(f)} caseHref={caseHref} homeHref={homeHref()} />
        ) : caseId && !selectedCase ? (
          <div className="nf">
            <h1>Case not found</h1>
            <p>There is no case “{caseId}”.</p>
            <a className="back-pill" href="#/">Back to all cases</a>
          </div>
        ) : selectedCase ? (
          <CaseDetail
            key={selectedCase.id}
            c={selectedCase}
            section={section}
            onSection={(id) => go(caseHref(selectedCase.id, id), { replace: true })}
            homeHref={homeHref()}
            indHref={industryHref(industryStyle(selectedCase).name)}
            onBack={backToList}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
          />
        ) : indName ? (
          <IndustryPage
            group={group}
            shown={groupShown}
            f={f}
            onFilter={onFilter}
            onSort={(sort) => onFilter({ sort })}
            onReset={() => onFilter({ tier: null, nature: null, q: null })}
            onOpen={openCase}
            homeHref={homeHref()}
          />
        ) : view === "network" ? (
          <NetworkView cases={CASES} visibleIds={visibleIds} onOpen={openCase} onIsland={openIndustry} focus={focus} onFocus={onFocus} />
        ) : view === "map" ? (
          <SeaChart cases={CASES} visibleIds={visibleIds} onOpen={openCase} onIsland={openIndustry} />
        ) : view === "board" ? (
          <IndustryBoard
            industries={industries}
            all={CASES}
            filtered={filtered}
            f={f}
            onFilter={onFilter}
            bsort={bsort}
            onBsort={(b) => go(homeHref({ bsort: b }), { replace: true })}
            industryHref={(n) => industryHref(n)}
            onOpen={openCase}
          />
        ) : (
          <Browse
            cases={filtered}
            total={CASES.length}
            filtered={hasFilters(f)}
            sort={f.sort}
            onSort={(sort) => onFilter({ sort })}
            onReset={() => onFilter({ tier: null, nature: null, ind: null, q: null })}
            onOpen={openCase}
          />
        )}
      </main>
    </div>
  );
}

/* =====================================================================
   Styles (ported from the colorful mockup)
   ===================================================================== */
const CSS = `

/* tokens (colours, type, radii, shadows) live in src/styles/tokens.js */
.fib-app{
  background:var(--canvas);color:var(--ink);height:100vh;
  display:flex;flex-direction:column;overflow:hidden;
  font-family:var(--font-body);-webkit-font-smoothing:antialiased;
}
.main-stage{flex:1;min-height:0;position:relative;overflow-y:auto;overflow-x:hidden;
  background-image:radial-gradient(70% 50% at 50% 0,var(--stage-glow),transparent 70%),linear-gradient(var(--grid-line) 1px,transparent 1px),linear-gradient(90deg,var(--grid-line) 1px,transparent 1px);
  background-size:100% 100%,40px 40px,40px 40px;background-attachment:local;}
.fib-app *{box-sizing:border-box;}
.fib-app h1,.fib-app h2,.fib-app h3{font-family:var(--font-display);}
.fib-app button{font-family:inherit;}
.fib-app .muted{color:var(--muted);}

/* "Still hatching" tooltip on Help. Opens just below the link (the top bar has
   too little headroom above it), layered over everything on the page. */
.help-wrap{position:relative;display:inline-flex;}
.wip-tip{position:absolute;top:calc(100% + 12px);left:50%;z-index:100;
  width:max-content;max-width:230px;transform:translate(-50%,4px);
  display:block;text-align:center;font-size:12px;line-height:1.5;color:var(--ink);font-weight:400;
  background:var(--surface-2);border:1px solid var(--hairline-strong);border-radius:12px;padding:10px 14px 11px;
  box-shadow:var(--shadow-float);
  opacity:0;visibility:hidden;pointer-events:none;
  transition:opacity .16s ease,transform .16s ease,visibility .16s;}
.wip-tip::before{content:"";position:absolute;top:-7px;left:50%;width:12px;height:12px;
  background:var(--surface-2);border-left:1px solid var(--hairline-strong);border-top:1px solid var(--hairline-strong);
  border-radius:3px 0 0 0;transform:translateX(-50%) rotate(45deg);}
.wip-tip strong{font-family:var(--font-display);font-weight:700;color:var(--strain-ink);}
/* Green variant for "About us" */
.wip-tip.tip-green{border-color:var(--improvement);}
.wip-tip.tip-green::before{border-color:var(--improvement);}
.wip-tip.tip-green strong{color:var(--improvement-ink);}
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
.pill{border:1.5px solid var(--navy-line);background:transparent;color:var(--navy-text);padding:7px 14px;border-radius:100px;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:border-color .15s ease,color .15s ease,background .15s ease,transform .1s ease;}
.pill:hover{border-color:var(--paper);color:var(--paper);transform:translateY(-1px);}
.pill.active{background:var(--signal);color:var(--navy);border-color:var(--signal);box-shadow:0 0 16px -4px var(--glow);}
.pill:focus-visible{outline:2px solid var(--signal);outline-offset:2px;}
.pill-sig{display:inline-flex;align-items:flex-end;gap:1.5px;height:9px;}
.pill-sig i{display:block;width:2.5px;border-radius:.8px;background:currentColor;opacity:.3;}
.pill-sig i.on{opacity:1;}

/* Hero — sea-gradient band + white card, matching the prototype's compact
   hero. Sea colors echo the sea chart's own ocean palette (var(--sea-1) ->
   var(--sea-2) -> var(--sea-3)), distinct from the navy top bar. */
.hero-sea{background:radial-gradient(60% 120% at 12% 0,color-mix(in srgb,var(--isl,var(--signal)) 24%,transparent),transparent 70%),radial-gradient(50% 90% at 100% 0,rgba(155,140,255,.10),transparent 70%),linear-gradient(180deg,#0A1222,transparent);padding:22px 0 30px;border-bottom:1px solid var(--hairline);}
.hero-inner{max-width:1180px;margin:0 auto;padding:0 48px;display:flex;flex-direction:column;gap:14px;}
.back-pill{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;background:var(--surface);border:1px solid var(--hairline-strong);border-radius:var(--r-pill);padding:8px 15px;font-size:13px;font-weight:700;color:var(--ink);cursor:pointer;transition:border-color var(--t-fast),box-shadow var(--t-fast);}
.back-pill:hover{border-color:var(--signal);box-shadow:0 0 18px -6px var(--glow);}
.lb-sig{display:inline-flex;align-items:flex-end;gap:1.5px;height:9px;}
.lb-sig i{display:block;width:3px;border-radius:.8px;background:currentColor;opacity:.28;}
.lb-sig i.on{opacity:1;}
.hero-top{display:flex;align-items:center;flex-wrap:wrap;gap:10px 16px;}
.back-pill{text-decoration:none;}
.crumbs{display:flex;align-items:center;gap:7px;font-family:var(--font-mono);font-size:12px;font-weight:700;color:var(--ink);background:var(--crumbs-bg);border:1px solid var(--hairline);border-radius:var(--r-pill);padding:6px 14px;}
.crumbs a{color:var(--sea-link);text-decoration:none;border-bottom:1.5px solid transparent;}
.crumbs a:hover{border-bottom-color:currentColor;}
.crumbs span{opacity:.5;}
.nf{max-width:560px;margin:90px auto;padding:0 24px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;}

.hero-card{background:linear-gradient(135deg,rgba(18,32,57,.92),rgba(13,22,40,.92));border:1px solid var(--hairline-strong);border-radius:var(--r-lg);padding:20px 24px;display:flex;align-items:flex-start;gap:18px;box-shadow:var(--shadow-float);}
.hero-badge{width:62px;height:62px;border-radius:50%;border:1.5px solid var(--isl,var(--signal));background:color-mix(in srgb,var(--isl,var(--signal)) 14%,transparent);box-shadow:0 0 24px -6px var(--isl,var(--signal));display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.hero-main{min-width:0;}
.hero-tags{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;}
.tag{font-family:var(--font-mono);font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:6px;background:var(--surface-3);color:var(--muted);display:inline-flex;align-items:center;gap:6px;}
.tag.dis{background:var(--disruption-tint);color:var(--disruption-ink);}
.tag.imp{background:var(--improvement-tint);color:var(--improvement-ink);}
.hero-title{font-family:var(--font-display);font-weight:700;font-size:clamp(22px,2.8vw,32px);line-height:1.12;margin:0;letter-spacing:-0.02em;color:var(--ink);}
.hero-sub{font-size:14px;color:var(--muted);margin:6px 0 0;line-height:1.5;max-width:72ch;}


/* Detail */
.detail{max-width:1180px;margin:0 auto;padding:8px 48px 60px;}
.flow-label{font-family:var(--font-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:10px;font-weight:700;}
.decision-block{background:var(--surface);border:1.5px solid var(--hairline);box-shadow:var(--shadow-chunky);border-radius:12px;padding:14px 16px;}
.decision-block-title{font-family:var(--font-display);font-weight:700;font-size:15.5px;line-height:1.3;margin-bottom:6px;display:flex;gap:10px;align-items:flex-start;}
.dno-pin{flex-shrink:0;width:28px;height:28px;border-radius:50%;background:var(--signal-tint);color:var(--signal-ink);border:1.5px solid var(--signal);font-family:var(--font-mono);font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;}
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
.score-val{font-family:var(--font-display);font-size:12.5px;font-weight:600;color:var(--muted);text-align:right;}
.kpi-bar-track{height:6px;border-radius:3px;background:var(--hairline);overflow:hidden;}
.kpi-bar-fill{height:100%;border-radius:3px;}
.kpi-bar-fill.down{background:linear-gradient(90deg,var(--disruption),var(--signal));}
.kpi-bar-fill.up{background:linear-gradient(90deg,var(--improvement),var(--improvement-ink));}

.step-heading{font-size:19px;font-weight:700;margin:0 0 12px;letter-spacing:-0.01em;}
.step-text{font-size:15px;line-height:1.7;margin:0;}
.step-btn{display:inline-flex;align-items:center;gap:8px;border:none;cursor:pointer;font-size:14px;font-weight:600;padding:11px 22px;border-radius:100px;transition:transform .1s ease,background .15s ease;}
.step-btn.primary{background:var(--signal);color:var(--navy);box-shadow:0 0 20px -6px var(--glow);}
.step-btn.primary:hover{background:var(--signal-ink);transform:translateY(-1px);}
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
.comic-position strong{font-family:var(--font-display);font-size:15px;color:var(--ink);font-weight:700;}
.comic-pagetag{margin-left:8px;padding:3px 10px;border-radius:100px;background:var(--surface);border:1px solid var(--hairline-strong);font-size:11.5px;}
.comic-tools{display:flex;gap:8px;flex-wrap:wrap;}
.comic-tool{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;color:var(--muted);
  background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:100px;padding:7px 14px;cursor:pointer;
  transition:border-color .15s ease,color .15s ease,background .15s ease;}
.comic-tool:hover{border-color:var(--ink);color:var(--ink);}
.comic-tool.on{background:var(--signal);border-color:var(--signal);color:var(--navy);}
.comic-tool:focus-visible{outline:2px solid var(--focus);outline-offset:2px;}

.comic-stage{display:flex;align-items:center;justify-content:center;background:var(--comic-stage);border:1px solid var(--hairline-strong);
  border-radius:14px;padding:clamp(10px,2vw,22px);min-height:320px;}

/* The inline panel is a button — the whole thing is the hit target for the overlay.
   width:100% matters: .comic-frame sizes itself with min(100%, ...), and a
   shrink-to-fit parent would leave that percentage with nothing definite to
   resolve against, collapsing the panel to a few pixels. */
.comic-open{background:none;border:none;padding:0;cursor:zoom-in;display:flex;
  align-items:center;justify-content:center;width:100%;border-radius:8px;}
.comic-open:focus-visible{outline:3px solid var(--focus);outline-offset:4px;}
.comic-open:hover .comic-open-badge{opacity:1;transform:translateY(0);}
.comic-open:hover .comic-frame{box-shadow:0 0 0 1px var(--signal),0 0 30px -6px var(--glow);}
/* width:min(100%, stage-height x aspect) is the fit-inside-the-box rule — the
   panel grows until it runs out of either height or width, never distorting. */
.comic-frame{position:relative;overflow:hidden;background:#fff;border:2px solid var(--hairline-strong);border-radius:6px;
  width:min(100%,calc(var(--stageh) * var(--a,1.5)));height:auto;max-height:var(--stageh);
  box-shadow:0 14px 34px -12px rgba(0,0,0,.8);flex-shrink:0;transition:box-shadow .18s ease;}
.comic-bitmap{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain;display:block;
  image-rendering:auto;user-select:none;}
.comic-open-badge{position:absolute;right:12px;bottom:12px;display:inline-flex;align-items:center;gap:6px;
  background:rgba(29,43,46,0.86);color:#fff;font-size:11.5px;font-weight:600;padding:6px 12px;border-radius:100px;
  opacity:0;transform:translateY(4px);transition:opacity .18s ease,transform .18s ease;pointer-events:none;}
.comic-skeleton{position:absolute;inset:0;background:linear-gradient(100deg,var(--surface) 30%,var(--surface-3) 50%,var(--surface) 70%);
  background-size:200% 100%;animation:comicshim 1.2s ease-in-out infinite;}
@keyframes comicshim{from{background-position:180% 0;}to{background-position:-40% 0;}}
.comic-missing{text-align:center;color:var(--muted);padding:50px 20px;display:flex;flex-direction:column;align-items:center;gap:8px;}
.comic-missing p{margin:0;font-size:14px;}
.comic-missing code{font-size:11.5px;background:var(--surface);border:1px solid var(--hairline);padding:3px 8px;border-radius:5px;}

/* Full-screen overlay */
.comic-lightbox{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;
  gap:clamp(8px,2vw,28px);padding:clamp(12px,3vw,40px);animation:lbfade .16s ease-out;}
@keyframes lbfade{from{opacity:0;}to{opacity:1;}}
.comic-lb-backdrop{position:absolute;inset:0;background:rgba(3,6,13,0.95);cursor:zoom-out;}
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
  font-family:var(--font-display);font-size:12.5px;font-weight:600;color:rgba(255,255,255,0.78);
  background:rgba(255,255,255,0.10);padding:7px 16px;border-radius:100px;white-space:nowrap;}

/* Whole-page overview: the four panels of the current page, side by side */
.comic-pagegrid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;max-height:var(--stageh);overflow:auto;width:100%;
  align-content:start;padding:2px;}
.comic-thumb{border:2px solid var(--hairline-strong);border-radius:6px;overflow:hidden;background:#fff;cursor:pointer;padding:0;line-height:0;
  transition:transform .15s ease,box-shadow .15s ease;}
.comic-thumb:hover{transform:translateY(-2px);box-shadow:0 0 0 1px var(--signal),0 0 20px -6px var(--glow);}
.comic-thumb.active{outline:3px solid var(--accent-yellow);outline-offset:2px;}
.comic-thumb:focus-visible{outline:3px solid var(--focus);outline-offset:2px;}
.comic-thumb img{width:100%;height:auto;display:block;}

.comic-nav-row{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:18px;}
.comic-dots{display:flex;gap:5px;flex-wrap:wrap;justify-content:center;}
.comic-dot{width:10px;height:10px;border-radius:50%;background:var(--hairline-strong);border:none;padding:0;cursor:pointer;transition:background .15s ease,transform .15s ease;}
.comic-dot:hover{transform:scale(1.25);}
.comic-dot.active{background:var(--signal);box-shadow:0 0 10px var(--glow);transform:scale(1.25);}
.comic-dot.page-break{margin-left:14px;position:relative;}
.comic-dot.page-break::before{content:"";position:absolute;left:-8px;top:-1px;width:1px;height:12px;background:var(--hairline-strong);}
.comic-hint{font-size:11.5px;color:var(--muted);margin-top:14px;text-align:center;}
.placeholder-note{font-size:11.5px;color:var(--muted);font-style:italic;margin-top:16px;text-align:center;}

/* Caption-card fallback for cases with no artwork yet */
.comic-placeholder{border:1px solid var(--hairline-strong);border-radius:10px;width:100%;max-width:820px;min-height:340px;position:relative;
  overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;background:radial-gradient(70% 70% at 50% 40%,color-mix(in srgb,var(--dot-color) 16%,transparent),transparent),var(--surface);}
.comic-placeholder-bg{position:absolute;inset:0;background-image:radial-gradient(circle,var(--dot-color,var(--muted)) 1.6px,transparent 1.7px);background-size:16px 16px;opacity:0.28;}
.comic-placeholder-scene{position:relative;flex:1;display:flex;align-items:center;justify-content:center;min-height:190px;}
.comic-placeholder-caption{position:relative;background:rgba(4,7,15,.85);border-top:1px solid var(--hairline-strong);color:var(--ink);padding:16px 20px;}
.comic-caption-label{display:inline-block;background:var(--signal);color:var(--navy);font-family:var(--font-display);font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:4px;margin-bottom:8px;}
.comic-placeholder-caption p{margin:0;font-size:14.5px;line-height:1.55;font-weight:500;}

/* Voyage page: sticky section nav + always-on sections (replaces the old
   chooser -> single-mode -> complete flow). */
.secbar{position:sticky;top:0;z-index:10;background:var(--bar-bg);border-bottom:1px solid var(--hairline);box-shadow:0 10px 20px -16px rgba(0,0,0,.9);}
.secbar-inner{max-width:1180px;margin:0 auto;display:flex;gap:4px;overflow-x:auto;padding:8px 48px;scrollbar-width:none;}
.secbar-inner::-webkit-scrollbar{display:none;}
.seclink{white-space:nowrap;background:none;border:none;font-size:13.5px;font-weight:700;color:var(--muted);padding:7px 13px;border-radius:var(--r-pill);display:inline-flex;gap:6px;align-items:center;cursor:pointer;transition:background var(--t-med) var(--ease),color var(--t-med) var(--ease),box-shadow var(--t-med) var(--ease);}
.seclink:hover{color:var(--ink);background:var(--surface);}
.seclink.current{background:var(--signal-tint);color:var(--signal-ink);box-shadow:inset 0 0 0 1px rgba(79,216,255,.45),0 0 18px -8px var(--glow);}
.voyage-sections{display:flex;flex-direction:column;counter-reset:sec;}
.voyage-section{padding-top:40px;scroll-margin-top:56px;counter-increment:sec;}
.decision-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;margin-top:10px;}


/* ---- Voyage page sections (prototype styles) ---- */
.sec-head h2{font-family:var(--font-display);font-size:26px;font-weight:700;margin:0;letter-spacing:-0.02em;color:var(--ink);display:flex;align-items:center;gap:12px;}
.sec-head h2::before{content:counter(sec,decimal-leading-zero);font-family:var(--font-mono);font-size:12px;font-weight:700;color:var(--signal-ink);background:var(--signal-tint);border:1px solid rgba(79,216,255,.4);border-radius:var(--r-sm);padding:3px 8px;}
.sec-head .intro{font-size:14.5px;color:var(--muted);line-height:1.55;max-width:70ch;margin:6px 0 16px;}
.sec-head:not(:has(.intro)) h2{margin-bottom:16px;}
.missing{border:1.5px dashed var(--hairline-strong);border-radius:14px;padding:18px;color:var(--muted);font-size:14px;line-height:1.5;background:var(--surface);}
.step-btn.line{background:var(--surface);border:1.5px solid var(--hairline-strong);color:var(--ink);}
.step-btn.line:hover{border-color:var(--ink);}

/* Impact tiles */
.impact-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;}
.stat-tile{--tone:var(--disruption);--tone-tint:var(--disruption-tint);--tone-ink:var(--disruption-ink);
  background:var(--surface);border:1.5px solid var(--hairline);box-shadow:var(--shadow-chunky);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden;}
.stat-tile::before{content:"";position:absolute;inset:0 0 auto 0;height:2px;background:var(--tone);box-shadow:0 0 14px var(--tone);}
.stat-tile.lift{--tone:var(--improvement);--tone-tint:var(--improvement-tint);--tone-ink:var(--improvement-ink);}
.stat-tile.info{--tone:var(--info);--tone-tint:var(--info-tint);--tone-ink:var(--info-ink);}
.stat-tile.big{background:linear-gradient(160deg,var(--tone-tint),var(--surface) 70%);border-color:var(--tone);}
.stat-ico{width:30px;height:30px;border-radius:9px;background:var(--tone-tint);color:var(--tone-ink);display:flex;align-items:center;justify-content:center;}
.stat-v{font-family:var(--font-display);font-weight:700;font-size:clamp(28px,3.4vw,40px);line-height:1;letter-spacing:-0.02em;color:var(--tone-ink);font-variant-numeric:tabular-nums;}
.stat-l{font-size:13.5px;line-height:1.35;color:var(--ink);}
.cmp{display:flex;flex-direction:column;gap:5px;margin-top:4px;}
.cmp-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:11px;color:var(--muted);}
.cmp-row b{font-family:var(--font-mono);font-size:11px;color:var(--ink);}
.cmp-track{height:8px;border-radius:4px;background:var(--hairline);overflow:hidden;}
.cmp-track i{display:block;height:100%;background:var(--faint);border-radius:4px;}
.cmp-row.now .cmp-track i{background:var(--tone);}
@media (max-width:980px){.impact-grid{grid-template-columns:repeat(2,minmax(0,1fr));}}
@media (max-width:640px){.impact-grid{gap:8px;}.stat-tile{padding:12px;}}

/* Your call — multiple choice */
.predict{background:linear-gradient(160deg,var(--signal-tint),var(--surface) 58%);border:1.5px solid var(--hairline);box-shadow:var(--shadow-chunky);border-radius:18px;padding:22px;}
.opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;}
.opt{border:2px solid var(--hairline-strong);background:var(--surface);border-radius:12px;padding:13px 14px;text-align:left;font-size:14px;line-height:1.4;display:flex;gap:10px;align-items:flex-start;cursor:pointer;color:var(--ink);transition:border-color .15s ease,transform .15s ease;}
.opt:hover:not(:disabled){border-color:var(--signal);box-shadow:0 0 18px -8px var(--glow);transform:translateY(-1px);}
.opt:disabled{cursor:default;}
.opt:focus-visible{outline:3px solid var(--signal);outline-offset:2px;}
.opt .dno{font-family:var(--font-mono);font-weight:700;font-size:12px;color:var(--muted);min-width:26px;padding-top:1px;}
.opt .otitle{flex:1;min-width:0;}
.opt .osc{font-family:var(--font-mono);font-weight:700;font-size:12.5px;}
.opt.right{border-color:var(--improvement);background:var(--improvement-tint);}
.opt.wrong{border-color:var(--disruption);background:var(--disruption-tint);}
.opt.shake{animation:optShake .32s ease;}
@keyframes optShake{20%{transform:translateX(-6px)}50%{transform:translateX(6px)}80%{transform:translateX(-3px)}}
.reveal{margin-top:16px;padding:14px 16px;border-radius:12px;background:var(--surface);border:1.5px solid var(--hairline);font-size:14px;line-height:1.55;}
.reveal-actions{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;}

/* The route — flow diagram */
.flow-card{background:var(--surface);border:1.5px solid var(--hairline);box-shadow:var(--shadow-chunky);border-radius:20px;padding:20px 22px 18px;}
.flow-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;}
.moment-pill{font-family:var(--font-display);font-weight:700;font-size:17px;padding:8px 16px;border-radius:999px;background:var(--signal-tint);color:var(--ink);transition:background .3s;}
.moment-pill.hit{background:var(--disruption-tint);color:var(--disruption-ink);}
.moment-pill.lift{background:var(--improvement-tint);color:var(--improvement-ink);}
.flow-legend{display:flex;gap:16px;font-size:13px;color:var(--muted);flex-wrap:wrap;}
.flow-legend span{display:inline-flex;align-items:center;gap:7px;}
.lk{width:22px;height:4px;display:inline-block;background-repeat:repeat-x;}
.lk.flow{background-image:radial-gradient(circle,var(--flow) 1.8px,transparent 2.2px);background-size:6px 4px;}
.lk.thin{background-image:radial-gradient(circle,var(--strain) 1.8px,transparent 2.2px);background-size:6px 4px;}
.lk.cut{background-image:linear-gradient(90deg,var(--disruption) 0 5px,transparent 5px 8px);background-size:8px 2px;background-position:0 1px;}
.lk.boost{background-image:radial-gradient(circle,var(--improvement) 2.2px,transparent 2.6px);background-size:5px 4px;}
.flow-scroll{overflow-x:auto;margin:18px -4px 6px;padding:0 4px;}
.flow-stage{position:relative;margin:0 auto;}
.flow-svg{position:absolute;inset:0;overflow:visible;}
.rail{fill:none;stroke:var(--rail);stroke-width:2.2;transition:stroke .4s;}
.rail.thin{stroke:var(--rail-thin);}.rail.cut{stroke:transparent;}.rail.boost{stroke:var(--rail-boost);}
.beads{fill:none;stroke:var(--flow);stroke-width:5;stroke-linecap:round;stroke-dasharray:0 13;animation:beads 1.6s linear infinite;transition:stroke .4s;}
.beads.thin{stroke:var(--strain);stroke-dasharray:0 26;animation-duration:3.6s;}
.beads.cut{stroke:var(--disruption);stroke-width:2.2;stroke-linecap:butt;stroke-dasharray:7 6;animation:none;}
.beads.boost{stroke:var(--improvement);stroke-width:5.5;stroke-dasharray:0 10;animation-duration:.7s;}
@keyframes beads{to{stroke-dashoffset:-26}}
.fnode{position:absolute;background:var(--surface);border:2px solid var(--hairline-strong);border-radius:12px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:2px;padding:6px 10px;cursor:pointer;color:var(--ink);transition:border-color .3s,background .3s,transform .15s,box-shadow .2s;}
.fnode b{font-family:var(--font-display);font-size:14.5px;line-height:1.15;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
.fnode span{font-size:12px;color:var(--muted);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fnode:hover{transform:translateY(-2px);}
.fnode:focus-visible{outline:3px solid var(--signal);outline-offset:2px;}
.fnode.sel{border-color:var(--signal);border-width:2px;box-shadow:0 0 22px -6px var(--glow);}
.fnode.down{border-color:var(--disruption);background:var(--disruption-tint);}
.fnode.down b{color:var(--disruption-ink);}
.fnode.strain{border-color:var(--strain);background:var(--strain-tint);}
.fnode.up{border-color:var(--improvement);background:var(--improvement-tint);}
.fnode.down::before{content:"";position:absolute;inset:-6px;border-radius:15px;border:2px solid var(--disruption);opacity:0;animation:fpulse 1.8s ease-out infinite;}
@keyframes fpulse{0%{transform:scale(.96);opacity:.6}100%{transform:scale(1.06);opacity:0}}
.timeline{display:flex;align-items:center;gap:14px;margin-top:8px;}
.play{width:40px;height:40px;border-radius:50%;border:none;background:var(--signal);box-shadow:0 0 18px -4px var(--glow);display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;}
.play svg{width:16px;height:16px;fill:var(--navy);}
.tl-track{flex:1;display:flex;position:relative;min-width:0;}
.tl-track::before{content:"";position:absolute;left:8px;right:8px;top:8px;height:3px;background:var(--hairline);border-radius:2px;}
.tl-step{flex:1;background:none;border:none;padding:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px;position:relative;text-align:left;min-width:0;cursor:pointer;}
.tl-step:last-child{align-items:flex-end;text-align:right;}
.tl-step:not(:first-child):not(:last-child){align-items:center;text-align:center;}
.tl-dot{width:19px;height:19px;border-radius:50%;background:var(--surface);border:3px solid var(--hairline-strong);position:relative;z-index:1;transition:all .25s;}
.tl-step.past .tl-dot{border-color:var(--muted);background:var(--muted);}
.tl-step.on .tl-dot{border-color:var(--signal-ink);background:var(--signal);box-shadow:0 0 12px var(--glow);transform:scale(1.2);}
.tl-step.on.hit .tl-dot{background:var(--disruption);border-color:var(--disruption-ink);}
.tl-step.on.lift .tl-dot{background:var(--improvement);border-color:var(--improvement-ink);}
.tl-label{font-size:12.5px;font-weight:700;color:var(--muted);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.tl-step.on .tl-label{color:var(--ink);}
.moment-text{font-size:14px;line-height:1.5;color:var(--ink);margin:12px 0 0;min-height:21px;max-width:80ch;}
.flow-detail{border-top:1px solid var(--hairline);margin-top:16px;padding-top:14px;font-size:15px;}
.flow-detail b{font-family:var(--font-display);font-size:18px;}
.fd-state{color:var(--muted);font-size:15px;}
.fd-state.down{color:var(--disruption-ink);}.fd-state.strain{color:var(--strain-ink);}.fd-state.up{color:var(--improvement-ink);}
.flow-detail p{margin:6px 0 0;line-height:1.55;max-width:80ch;font-size:14px;}
@media (max-width:640px){.fnode.small{padding:4px 6px;}.fnode.small b{font-size:12.5px;}.fnode.small span{font-size:10.5px;}.flow-card{padding:16px;}.moment-pill{font-size:15px;}.tl-label{font-size:11px;white-space:normal;}}
@media (prefers-reduced-motion:reduce){.beads,.fnode.down::before,.opt.shake{animation:none;}}

/* Case file — folds */
.files{display:flex;flex-direction:column;gap:8px;}
details.file{background:var(--surface);border:1.5px solid var(--hairline);box-shadow:var(--shadow-chunky);border-radius:14px;}
details.file summary{cursor:pointer;padding:14px 18px;font-weight:700;font-family:var(--font-display);font-size:15.5px;}
details.file[open] summary{border-bottom:1px solid var(--hairline);margin-bottom:12px;}
.file-body{padding:0 16px 16px;}
.file-text{font-size:14px;line-height:1.6;margin:0;}
.story{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;}
.story-card{border:1.5px solid var(--hairline);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:8px;}
.story-label{font-family:var(--font-mono);font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);}
.story-text{font-size:14px;line-height:1.6;}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;}
.kpi{border:1.5px solid var(--hairline);border-radius:10px;padding:10px 12px;}
.kpi b{display:block;font-size:12.5px;margin-bottom:3px;}
.kpi span{font-size:12.5px;color:var(--muted);line-height:1.45;}
/* Bottom case nav */
.detail-nav{max-width:1180px;margin:48px auto 0;padding:24px 48px 100px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--hairline);}
.nav-btn{display:flex;align-items:center;gap:8px;background:var(--surface);border:1.5px solid var(--hairline);border-radius:var(--r-pill);box-shadow:var(--shadow-chunky);cursor:pointer;color:var(--ink);font-size:13.5px;font-weight:700;padding:10px 18px;transition:transform var(--t-fast) var(--ease);}
.nav-btn:hover{transform:translateY(-2px);border-color:var(--signal);box-shadow:var(--shadow-lift);}
.nav-btn.next{margin-left:auto;}

/* Classic theme: the original nautical look for the few places that differ in structure, not just colour */
[data-theme="classic"] .main-stage{background-size:100% 100%,32px 32px,32px 32px;}
[data-theme="classic"] .hero-sea{background:radial-gradient(120% 140% at 50% 0,var(--sea-1),var(--sea-2) 55%,var(--sea-3));border-bottom:0;padding-bottom:34px;}
[data-theme="classic"] .back-pill{background:var(--navy);color:var(--paper);border:0;box-shadow:0 3px 0 rgba(7,30,44,.35);}
[data-theme="classic"] .back-pill:hover{transform:translateY(-1px);box-shadow:0 3px 0 rgba(7,30,44,.35);}
[data-theme="classic"] .crumbs{font-family:var(--font-body);font-size:12.5px;border:0;}
[data-theme="classic"] .crumbs a{color:var(--sea-ink);}
[data-theme="classic"] .hero-card{background:var(--paper);border:5px solid var(--sand);box-shadow:var(--shadow-chunky),var(--shadow-float);}
[data-theme="classic"] .hero-badge{border:4px solid var(--navy);background:color-mix(in srgb,var(--isl) 22%,#fff);box-shadow:none;}
[data-theme="classic"] .hero-title,[data-theme="classic"] .sec-head h2,[data-theme="classic"] .stat-v,[data-theme="classic"] .moment-pill{font-weight:800;letter-spacing:-0.02em;}
[data-theme="classic"] .tag{background:var(--canvas);}
[data-theme="classic"] .seclink.current{background:var(--navy);color:var(--paper);box-shadow:inset 0 -3px 0 var(--signal);}
[data-theme="classic"] .sec-head h2::before{color:var(--navy);background:var(--signal);border:0;padding:4px 8px;box-shadow:0 2px 0 rgba(14,42,59,.25);}
[data-theme="classic"] .dno-pin{background:var(--navy);color:var(--paper);border:3px solid var(--signal);}
[data-theme="classic"] .step-btn.primary{background:var(--navy);color:var(--paper);box-shadow:0 3px 0 rgba(7,30,44,.35);}
[data-theme="classic"] .step-btn.primary:hover{background:var(--navy-2);}
[data-theme="classic"] .stat-tile::before{height:5px;box-shadow:none;}
[data-theme="classic"] .comic-frame,[data-theme="classic"] .comic-thumb,[data-theme="classic"] .comic-placeholder{border:3px solid var(--ink);}
[data-theme="classic"] .comic-placeholder{background:#fff;}
[data-theme="classic"] .comic-placeholder-caption{background:var(--ink);color:#fff;border-top:0;}
[data-theme="classic"] .comic-tool.on{background:var(--ink);border-color:var(--ink);color:#fff;}
[data-theme="classic"] .comic-dot.active{background:var(--ink);box-shadow:none;}
[data-theme="classic"] .play{background:var(--ink);box-shadow:none;}
[data-theme="classic"] .play svg{fill:#fff;}
[data-theme="classic"] .tl-step.on .tl-dot{border-color:var(--ink);box-shadow:none;}
[data-theme="classic"] .fnode.sel{border-color:var(--ink);box-shadow:0 4px 14px rgba(14,42,59,.12);}
[data-theme="classic"] .opt:hover:not(:disabled){border-color:var(--ink);box-shadow:none;}
[data-theme="classic"] .pill.active{background:var(--paper);color:var(--navy);border-color:var(--paper);box-shadow:none;}
[data-theme="classic"] .detail-nav{border-top:1.5px dashed var(--hairline-strong);}
[data-theme="classic"] .nav-btn:hover{border-color:var(--hairline);box-shadow:var(--shadow-chunky);}
[data-theme="classic"] .wip-tip{background:#FFF9EC;border-color:#F6DFA6;}
[data-theme="classic"] .wip-tip::before{background:#FFF9EC;border-color:#F6DFA6;}
[data-theme="classic"] .wip-tip strong{color:#A2720C;}
[data-theme="classic"] .wip-tip.tip-green,[data-theme="classic"] .wip-tip.tip-green::before{background:#EEF8F2;border-color:#BFE3CD;}

@media (max-width:640px){
  .grid,.detail,.detail-nav,.hero-inner,.secbar-inner{padding-left:16px;padding-right:16px;}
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
