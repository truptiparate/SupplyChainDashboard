import { useMemo } from "react";
import Icon from "./Icon.jsx";
import StatsStrip, { PropBar, tierSegments } from "./StatsStrip.jsx";
import { isImprovement } from "../data/model.js";

/* Home "harbour board": one tile per industry, in a responsive grid, so 10 or 100
   industries both fit. Tiles are light (a handful of nodes each); the full lists live
   on the industry pages. */

export default function IndustryBoard({ industries, all, filtered, f, onFilter, bsort, onBsort, industryHref, onOpen }) {
  const visible = useMemo(() => new Set(filtered.map((c) => c.id)), [filtered]);

  const tiles = useMemo(() => {
    const list = industries.map((g) => ({ ...g, match: g.cases.filter((c) => visible.has(c.id)) }));
    return list.sort((a, b) =>
      (b.match.length > 0) - (a.match.length > 0) ||
      (bsort === "az" ? a.name.localeCompare(b.name) : b.match.length - a.match.length || a.name.localeCompare(b.name)));
  }, [industries, visible, bsort]);

  const anyFilter = filtered.length !== all.length;

  return (
    <div className="ib-page">
      <div className="ib-wrap">
        <StatsStrip title="Case library" scope={all} shown={filtered} industries={industries.length} f={f} onFilter={onFilter} />

        <div className="ib-bar">
          <h2>Industries</h2>
          <label className="ib-sort">
            Sort
            <select value={bsort} onChange={(e) => onBsort(e.target.value)}>
              <option value="">Most cases</option>
              <option value="az">Name A–Z</option>
            </select>
          </label>
        </div>

        <div className="ib-grid">
          {tiles.map((g) => {
            const n = g.match.length, total = g.cases.length;
            const imp = g.match.filter(isImprovement).length;
            return (
              <article key={g.name} className={`ib-tile${n ? "" : " dim"}`}
                style={{ "--isl": g.style.island, "--ind": g.style.fg, "--ind-bg": g.style.bg }}>
                <a className="ib-head" href={industryHref(g.name)}>
                  <span className="ib-badge"><Icon name={g.style.icon} size={22} color="var(--isl)" /></span>
                  <span className="ib-name">{g.name}</span>
                  <span className="ib-count">{anyFilter ? `${n}/${total}` : total}</span>
                </a>
                <div className="ib-body">
                  <PropBar small segments={tierSegments(g.match)} />
                  <p className="ib-split">
                    {n ? <><b>{n - imp}</b> disruption · <b>{imp}</b> improvement</> : "No case matches the filters"}
                  </p>
                  <ul className="ib-cases">
                    {g.match.slice(0, 3).map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => onOpen(c.id)}>
                          <span className="ib-id">{c.id.slice(-3).replace(/^0/, "")}</span>{c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <a className="ib-all" href={industryHref(g.name)}>
                    {n > 3 ? `All ${n} cases →` : "Open industry →"}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
      <style>{BOARD_CSS}</style>
    </div>
  );
}

const BOARD_CSS = `
.ib-page{min-height:100%;}
.ib-wrap{max-width:1280px;margin:0 auto;padding:26px 48px 80px;}
.ib-bar{display:flex;align-items:center;gap:12px;margin:8px 0 14px;}
.ib-bar h2{margin:0 auto 0 0;font-family:var(--font-mono);font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);}
.ib-sort{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:var(--muted);}
.ib-sort select{font:inherit;color:var(--ink);background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:10px;padding:6px 10px;cursor:pointer;}
.ib-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:16px;}
.ib-tile{background:linear-gradient(165deg,var(--surface-2),var(--surface) 55%);border-radius:var(--r-lg);overflow:hidden;box-shadow:var(--shadow-chunky);display:flex;flex-direction:column;transition:transform var(--t-fast) var(--ease),box-shadow var(--t-fast);}
.ib-tile:hover{transform:translateY(-3px);box-shadow:var(--shadow-lift);}
.ib-tile.dim{opacity:.4;}
.ib-head{display:flex;align-items:center;gap:12px;padding:14px 14px 10px;color:var(--ink);text-decoration:none;background:radial-gradient(90% 140% at 0 0,color-mix(in srgb,var(--isl) 22%,transparent),transparent 70%);border-top:2px solid var(--isl);}
.ib-badge{width:42px;height:42px;border-radius:50%;border:1.5px solid var(--isl);background:color-mix(in srgb,var(--isl) 12%,var(--navy));display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 0 18px -6px var(--isl);}
.ib-name{flex:1;min-width:0;font-family:var(--font-display);font-weight:700;font-size:18px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;}
.ib-count{font-family:var(--font-mono);font-weight:700;font-size:13px;background:var(--navy);color:var(--isl);border:1px solid color-mix(in srgb,var(--isl) 50%,transparent);border-radius:var(--r-pill);padding:3px 10px;}
.ib-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:10px;flex:1;}
.ib-split{margin:0;font-size:12.5px;color:var(--muted);}
.ib-split b{font-family:var(--font-mono);color:var(--ink);}
.ib-cases{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;}
.ib-cases button{display:flex;gap:8px;align-items:baseline;width:100%;text-align:left;background:none;border:0;border-radius:8px;padding:5px 6px;margin:0 -6px;font:inherit;font-size:13.5px;line-height:1.3;color:var(--ink);cursor:pointer;}
.ib-cases button:hover{background:var(--surface-3);}
.ib-id{font-family:var(--font-mono);font-size:11px;font-weight:700;color:var(--muted);min-width:22px;}
.ib-all{margin-top:auto;align-self:flex-start;font-size:13px;font-weight:700;color:var(--sea-link);text-decoration:none;}
.ib-all:hover{text-decoration:underline;}
/* classic theme: the original solid island-colour band */
[data-theme="classic"] .ib-page{background:linear-gradient(180deg,#CFEDF3 0,#E9F5F7 160px,transparent 380px);}
[data-theme="classic"] .ib-bar h2{font-family:var(--font-display);font-size:20px;font-weight:800;letter-spacing:0;text-transform:none;color:var(--ink);}
[data-theme="classic"] .ib-tile{background:var(--surface);}
[data-theme="classic"] .ib-head{background:var(--isl);color:var(--navy);border-top:0;padding:12px 14px;}
[data-theme="classic"] .ib-badge{background:var(--navy);border:0;box-shadow:0 3px 0 rgba(14,42,59,.25);}
[data-theme="classic"] .ib-name{font-weight:800;}
[data-theme="classic"] .ib-count{color:var(--paper);border:0;}
@media (max-width:700px){.ib-wrap{padding:18px 16px 60px;}}
`;
