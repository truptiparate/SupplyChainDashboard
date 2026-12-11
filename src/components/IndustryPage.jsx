import Icon from "./Icon.jsx";
import Browse from "./Browse.jsx";
import StatsStrip from "./StatsStrip.jsx";
import { TIERS } from "../data/model.js";

/* One industry, at #/industry/<name>: a hero in the island's colour, the overview bars
   for just this industry, and its cases through the same paged Browse grid. Replaces the
   old "+N" modal, so there is no overlay on top of the animated map any more. */

export default function IndustryPage({ group, shown, f, onFilter, onReset, onSort, onOpen, homeHref }) {
  if (!group) {
    return (
      <div className="nf">
        <h1>Industry not found</h1>
        <p>No case in the library belongs to this industry.</p>
        <a className="back-pill" href={homeHref}>Back to all industries</a>
      </div>
    );
  }
  const st = group.style;
  return (
    <div className="ipg" style={{ "--isl": st.island }}>
      <header className="ipg-hero">
        <div className="ipg-inner">
          <a className="ipg-back" href={homeHref}>← All industries</a>
          <div className="ipg-title">
            <span className="ipg-badge"><Icon name={st.icon} size={30} color="var(--isl)" /></span>
            <div>
              <h1>{group.name}</h1>
              <ul className="ipg-tiers">
                {TIERS.map((t, i) => {
                  const n = group.cases.filter((c) => c.tier === i).length;
                  return n ? <li key={t.name}><i style={{ background: t.hex }} />{n} {t.name}</li> : null;
                })}
              </ul>
            </div>
          </div>
        </div>
      </header>
      <div className="ipg-stats">
        <StatsStrip title={`${group.name} cases`} scope={group.cases} shown={shown} f={f} onFilter={onFilter} />
      </div>
      <Browse cases={shown} total={group.cases.length} filtered={shown.length !== group.cases.length}
        sort={f.sort} onSort={onSort} onReset={onReset} onOpen={onOpen} />
      <style>{PAGE_CSS}</style>
    </div>
  );
}

const PAGE_CSS = `
.ipg-hero{background:radial-gradient(55% 140% at 10% 0,color-mix(in srgb,var(--isl) 30%,transparent),transparent 70%),linear-gradient(180deg,#0A1222,transparent);border-bottom:1px solid var(--hairline);}
.ipg-inner{max-width:1280px;margin:0 auto;padding:18px 48px 24px;display:flex;flex-direction:column;gap:12px;}
.ipg-back{align-self:flex-start;font-size:13px;font-weight:700;color:var(--ink);text-decoration:none;background:var(--surface);border:1px solid var(--hairline-strong);border-radius:var(--r-pill);padding:6px 14px;}
.ipg-back:hover{border-color:var(--signal);}
.ipg-title{display:flex;align-items:center;gap:16px;}
.ipg-badge{width:64px;height:64px;border-radius:50%;border:1.5px solid var(--isl);background:color-mix(in srgb,var(--isl) 12%,var(--navy));display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 0 28px -6px var(--isl);}
.ipg-title h1{margin:0;font-family:var(--font-display);font-size:clamp(26px,3.4vw,38px);font-weight:700;letter-spacing:-0.01em;color:var(--ink);}
.ipg-tiers{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0;padding:0;list-style:none;}
.ipg-tiers li{display:flex;align-items:center;gap:6px;background:var(--surface);border:1px solid var(--hairline-strong);color:var(--ink);border-radius:var(--r-pill);padding:4px 11px;font-size:12px;font-weight:700;}
.ipg-tiers i{width:9px;height:9px;border-radius:50%;}
.ipg-stats{max-width:1280px;margin:0 auto;padding:22px 48px 0;}
.ipg-stats .ss-head{display:none;}
@media (min-width:901px){.ipg-stats .ss{grid-template-columns:1fr 1.4fr;}}
.ipg .br-page{background:none;}
[data-theme="classic"] .ipg-hero{background:var(--isl);border-bottom:6px solid var(--sand);}
[data-theme="classic"] .ipg-back{color:var(--navy);background:rgba(255,253,248,.7);border:0;}
[data-theme="classic"] .ipg-badge{background:var(--navy);border:0;box-shadow:0 4px 0 rgba(14,42,59,.3);}
[data-theme="classic"] .ipg-title h1{color:var(--navy);font-weight:800;}
[data-theme="classic"] .ipg-tiers li{background:var(--navy);color:var(--paper);border:0;}
@media (max-width:700px){.ipg-inner,.ipg-stats{padding-left:16px;padding-right:16px;}}
`;
