import { useCallback, useEffect, useRef } from "react";
import Icon from "../components/Icon.jsx";
import { TownScene, webglAvailable } from "./scene/TownScene.js";
import { FlatTown } from "./scene/FlatTown.js";
import { lookOf } from "./scene/look.js";
import { CAP, EXTRA } from "./sim.js";
import { play } from "./sound.js";

/* Puts a town on the page and keeps the HTML labels attached to it. Without WebGL the same town is
   drawn flat (FlatTown), so every page works either way. */
export const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let flatOnly = null; // asked once: does this browser do WebGL?

export function useTown({ game, has, vault = false, top = 56 }, key) {
  const host = useRef(null), scene = useRef(null), card = useRef(null), side = useRef(null);
  const tags = useRef({});
  const refit = useRef(() => {});
  const waitFor = useRef(null); // { test, done }: called once when test(sim) is true
  const tag = useCallback((name) => (el) => { if (el) tags.current[name] = el; else delete tags.current[name]; }, []);

  useEffect(() => {
    let sc, frame = 0, dead = false;
    const dry = [0, 0, 0];
    const start = (Town) => {
      sc = new Town(host.current, {
        game, has, vault, reduced: reducedMotion(), onEvent: play,
        onLost: () => { if (!dead) { sc.dispose(); start(FlatTown); } },
        onFrame: (project, sim) => {
          sim.shops.forEach((n, i) => { dry[i] = n ? 0 : dry[i] + 1; }); // empty = no box for half a second
          for (const [name, el] of Object.entries(tags.current)) {
            const show = LIVE[name] ? LIVE[name](sim, dry) : true;
            const state = show === true || show === false ? "" : show;
            if (el.hidden !== (show === false)) el.hidden = show === false;
            if (show === false) continue;
            if (state && el.dataset.state !== state) el.dataset.state = state;
            const p = project(el.dataset.at || name);
            if ((el.dataset.at || el.type === "button") && p.x > 0 && p.x < sc.w) { // trouble and choices near the edge of a phone stay readable
              const half = el.offsetWidth / 2 + 6;
              p.x = Math.min(Math.max(p.x, half), sc.w - half);
            }
            el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
            if (frame % 6 === 0 && LEVEL[name]) el.style.setProperty("--fill", LEVEL[name](sim).toFixed(2));
          }
          frame++;
          const w = waitFor.current;
          if (w?.test(sim)) { waitFor.current = null; w.done(); }
        },
      });
      scene.current = sc;
      fit();
      if (import.meta.env.DEV) window.__town = sc;
    };
    const fit = () => scene.current?.setInset({
      top, bottom: card.current ? card.current.offsetHeight + 12 : side.current && window.innerWidth <= 860 ? side.current.offsetHeight + 12 : 0, // free play on a phone: the panel lies at the bottom
      right: side.current && window.innerWidth > 860 ? side.current.offsetWidth + 16 : 0,
      left: host.current?.parentElement.querySelector(".tn-tower.left")?.offsetWidth || 0,
    });
    refit.current = fit;
    flatOnly ??= !webglAvailable();
    try { start(flatOnly ? FlatTown : TownScene); } catch { flatOnly = true; start(FlatTown); }
    const ro = new ResizeObserver(fit); // keep the town clear of the cards
    [card.current, side.current, host.current].forEach((el) => el && ro.observe(el));
    return () => { dead = true; ro.disconnect(); sc.dispose(); scene.current = null; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { host, scene, card, side, tag, waitFor, refit };
}

/* When a label shows (false = hidden), and in which state. */
const shop = (i) => (s, dry) => (dry[i] > 30 ? "empty" : "open");
const LIVE = {
  source: (s) => s.has.source && !s.broke.halt, depot: (s) => s.has.depot, depot2: (s) => s.has.depot2, source2: (s) => s.has.source2, harbour: (s) => s.has.sea,
  maker: (s) => s.has.maker && (s.has.depot && s.lack > 2.5 ? "empty" : "open"),
  shop0: shop(0), shop1: shop(1), shop2: shop(2),
  caught: (s) => s.has.sensor && s.ships.some((b) => b.wait > 0 && b.load), fog: (s) => !!s.broke.fog && !s.has.look,
  crash: (s) => s.broke.road === true, stuck: (s) => s.broke.canal === true, fire: (s) => !!s.broke.halt, ill: (s) => !!s.broke.bad && !s.has.check,
  flock: (s) => s.flock[0] || s.flock[1],
  screen0: (s) => s.broke.blind ? (s.has.tags && s.shops[0] < 4 ? "low" : "full") : false,
  order0: (s) => s.extra[0] > 0.3, order1: (s) => s.extra[1] > 0.3, order2: (s) => s.extra[2] > 0.3, order3: (s) => s.extra[3] > 0.3,
};
/* How full a stop is, 0 to 1, for the bars of the live view (and the order bubbles). */
const LEVEL = {
  source: (s) => s.source / CAP.source, source2: (s) => s.source2 / CAP.source2, maker: (s) => s.maker / CAP.maker, depot: (s) => s.depot / CAP.depot, depot2: (s) => s.depot2 / CAP.depot2, harbour: (s) => s.harbour / CAP.harbour,
  shop0: (s) => s.shops[0] / CAP.shop, shop1: (s) => s.shops[1] / CAP.shop, shop2: (s) => s.shops[2] / CAP.shop,
};
EXTRA.forEach((max, i) => { LEVEL[`order${i}`] = (s) => s.extra[i] / max; });

/* All labels of a town, with the names of its game. Which ones show depends on the town itself, see LIVE. */
export function Tags({ game, tag, digital, children }) {
  const { names: n, map } = lookOf(game);
  const bar = digital && <u className="tn-bar" />;
  return (
    <div className={`tn-tags${digital ? " digi" : ""}`}>
      {["source", "source2", "depot", "depot2", "harbour"].map((k) => <span key={k} ref={tag(k)} hidden className="tn-tag" aria-hidden="true">{n[k]}{bar}</span>)}
      <span ref={tag("maker")} hidden className="tn-tag" aria-hidden="true"><b className="open">{n.maker}</b><b className="empty">{n.idle}</b>{bar}</span>
      {[0, 1, 2].map((i) => (
        <span key={i} ref={tag(`shop${i}`)} className="tn-tag shop" aria-hidden="true">
          <b className="open"><Icon name="check" size={12} strokeWidth={3.4} /> {n.shop}</b>
          <b className="empty"><Icon name="close" size={12} strokeWidth={3.4} /> {n.empty}</b>{bar}
        </span>
      ))}
      {[["crash", "Blocked"], ["stuck", n.stuck], ["flock", "Late"], ["fire", n.halt], ["ill", n.bad], ...(map.rail ? [["caught", n.caught]] : []), ...(game?.way === "behind" ? [["fog", n.fog]] : [])].map(([k, t]) => (
        <span key={k} ref={tag(k)} data-at={{ fire: game ? "halt" : "fire", caught: "alarm", fog: "behind" }[k]} hidden className="tn-tag bad" aria-hidden="true"><Icon name="alert" size={13} strokeWidth={2.6} /> {t}</span>
      ))}
      <span ref={tag("screen0")} hidden className="tn-tag screen" aria-hidden="true"><Icon name="screen" size={13} strokeWidth={2.4} /> <b className="full">Screen: full</b><b className="low">Screen: nearly empty</b></span>
      {[["shop1", 1], ["depot", 4], ["maker", 9], ["source", 20]].map(([at, n], i) => (
        <span key={at} ref={tag(`order${i}`)} data-at={at} hidden className={`tn-order o${i}`} aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} style={{ "--k": k / n }} />)}</span>
      ))}
      {children}
    </div>
  );
}
