import { useEffect, useRef, useState } from "react";
import CaseCard, { CARD_CSS } from "./CaseCard.jsx";

/* Browse — the scalable way through the library: a searchable, filterable, sortable
   card grid. Filtering happens upstream (lib/filter.js); this only draws the result,
   a page at a time, so a few hundred cases stay light. */

const PAGE = 24;

export default function Browse({ cases, total, sort, onSort, onReset, filtered, onOpen }) {
  const [limit, setLimit] = useState(PAGE);
  const sentinel = useRef(null);

  // a new result list starts again from the first page
  useEffect(() => { setLimit(PAGE); }, [cases]);

  // load the next page as the end of the grid scrolls into view
  useEffect(() => {
    const el = sentinel.current;
    if (!el || limit >= cases.length || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setLimit((n) => n + PAGE); }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, cases.length]);

  const shown = cases.slice(0, limit);

  return (
    <div className="br-page">
    <div className="br-wrap">
      <div className="br-head">
        <h1 className="br-count" aria-live="polite">
          {filtered ? `${cases.length} of ${total} cases` : `${total} cases`}
        </h1>
        <label className="br-sort">
          Sort
          <select value={sort} onChange={(e) => onSort(e.target.value)}>
            <option value="">Workbook order</option>
            <option value="name">Name A–Z</option>
            <option value="tier">Difficulty</option>
          </select>
        </label>
      </div>

      {cases.length === 0 ? (
        <div className="br-empty">
          <b>No cases match.</b>
          <span>Try a different search, or remove a filter.</span>
          <button type="button" className="br-clear" onClick={onReset}>Clear filters</button>
        </div>
      ) : (
        <>
          <div className="br-grid">
            {shown.map((c) => <CaseCard key={c.id} c={c} showIndustry onOpen={onOpen} />)}
          </div>
          {limit < cases.length && (
            <div ref={sentinel} className="br-more">
              <div className="br-grid br-skels" aria-hidden="true">
                {[0, 1, 2].map((i) => <span key={i} className="br-skel" />)}
              </div>
              <button type="button" className="br-clear" onClick={() => setLimit((n) => n + PAGE)}>
                Show more ({cases.length - limit} left)
              </button>
            </div>
          )}
        </>
      )}
      <style>{CARD_CSS}{BROWSE_CSS}</style>
    </div>
    </div>
  );
}

const BROWSE_CSS = `
.br-page{min-height:100%;}
.br-wrap{max-width:1280px;margin:0 auto;padding:24px 48px 80px;}
.br-head{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;}
.br-count{margin:0 auto 0 0;font-family:var(--font-display);font-size:26px;font-weight:700;letter-spacing:-0.01em;color:var(--ink);}
.br-sort{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--muted);}
.br-sort select{font:inherit;color:var(--ink);background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:10px;padding:7px 10px;cursor:pointer;}
.br-clear{font:inherit;font-size:13px;font-weight:700;color:var(--sea-link);background:var(--surface);border:1.5px solid var(--hairline-strong);border-radius:999px;padding:7px 14px;cursor:pointer;}
.br-clear:hover{border-color:var(--sea-link);}
.br-sort select:focus-visible,.br-clear:focus-visible{outline:3px solid var(--signal);outline-offset:2px;}
.br-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:16px;}
.br-more{display:flex;flex-direction:column;align-items:center;gap:18px;padding:16px 0 0;}
.br-skels{width:100%;}
.br-skel{height:150px;border-radius:16px;background:linear-gradient(100deg,var(--surface) 30%,var(--surface-3) 50%,var(--surface) 70%);background-size:200% 100%;animation:brShim 1.3s ease-in-out infinite;box-shadow:var(--shadow-chunky);}
@keyframes brShim{from{background-position:180% 0}to{background-position:-40% 0}}
.br-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:70px 20px;text-align:center;color:var(--muted);background:var(--surface);border:1.5px dashed var(--hairline-strong);border-radius:18px;}
.br-empty b{font-family:var(--font-display);font-size:20px;color:var(--ink);}
[data-theme="classic"] .br-page{background:linear-gradient(180deg,#CFEDF3 0,#E9F5F7 140px,transparent 340px);}
[data-theme="classic"] .br-count{font-weight:800;}
@media (max-width:700px){.br-wrap{padding:18px 16px 60px;}}
`;
