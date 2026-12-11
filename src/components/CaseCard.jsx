import { TIERS, isImprovement, natureLabel } from "../data/model.js";
import { industryStyle } from "../data/industries.js";

/* One case as a card: a node with a difficulty ring (the same mark as the network map).
   Shared by the List view and the industry pages. Hosts inject CARD_CSS. */

// Same pick as the case page's hero line: what triggered it / what the problem was.
export function hookOf(c) {
  const narrative = (isImprovement(c) ? c.improvement : c.disruption) || [];
  const key = isImprovement(c) ? "problem" : "trigger";
  return (narrative.find((d) => String(d.label).toLowerCase().includes(key)) || narrative[0])?.value || "";
}

export default function CaseCard({ c, dim, showIndustry, onOpen }) {
  const ind = industryStyle(c);
  return (
    <button
      type="button"
      className={`ip-card${dim ? " dim" : ""}`}
      style={{ "--tier": TIERS[c.tier].hex, "--isl": ind.island }}
      onClick={() => onOpen(c.id)}
    >
      <span className="ip-pin">
        {c.id.slice(-3).replace(/^0/, "")}
        <i className={isImprovement(c) ? "up" : ""}>{isImprovement(c) ? "↑" : "!"}</i>
      </span>
      <span className="ip-body">
        <b>{c.name}</b>
        <span className="ip-hook">{hookOf(c) || c.brand_group}</span>
        <span className="ip-tags">
          <em className="ip-tier">{TIERS[c.tier].name}</em>
          <em className={isImprovement(c) ? "ip-up" : "ip-down"}>{natureLabel(c)}</em>
          {showIndustry && <em className="ip-ind">{ind.name}</em>}
          <span className="ip-go">Open →</span>
        </span>
      </span>
    </button>
  );
}

export const CARD_CSS = `
.ip-card{position:relative;display:flex;gap:14px;align-items:flex-start;text-align:left;font:inherit;color:var(--ink);background:linear-gradient(160deg,var(--surface-2),var(--surface) 60%);border:0;border-radius:var(--r-lg);padding:16px 14px 14px;cursor:pointer;box-shadow:inset 0 1.5px 0 var(--isl,var(--signal)),var(--shadow-chunky);transition:transform .16s,box-shadow .16s;font-family:var(--font-body);}
.ip-card:hover,.ip-card:focus-visible{transform:translateY(-3px);box-shadow:inset 0 1.5px 0 var(--isl,var(--signal)),var(--shadow-lift);}
.ip-card:focus-visible{outline:2px solid var(--signal);outline-offset:2px;}
.ip-card.dim{opacity:.4;}
.ip-pin{position:relative;width:50px;height:50px;border-radius:50%;background:var(--pin-bg);border:2.5px solid var(--tier);box-shadow:0 0 16px -4px var(--tier);color:var(--paper);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-family:var(--font-mono);font-size:15px;font-weight:700;}
.ip-pin i{position:absolute;top:-8px;right:-8px;width:19px;height:19px;border-radius:50%;border:2px solid var(--surface);background:var(--disruption);color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-style:normal;}
.ip-pin i.up{background:var(--improvement);}
.ip-body{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1;align-self:stretch;}
.ip-body b{font-family:var(--font-display);font-size:15.5px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.ip-hook{font-size:13px;line-height:1.45;color:var(--muted);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}
.ip-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:auto;padding-top:2px;}
.ip-tags em{font-style:normal;font-size:11px;font-weight:700;border-radius:999px;padding:3px 9px;}
.ip-tier{background:color-mix(in srgb,var(--tier) 18%,transparent);color:var(--tier);border:1px solid color-mix(in srgb,var(--tier) 55%,transparent);font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.06em;font-size:10px!important;}
.ip-down{background:var(--disruption-tint);color:var(--disruption-ink);}
.ip-up{background:var(--improvement-tint);color:var(--improvement-ink);}
.ip-ind{background:color-mix(in srgb,var(--isl,var(--muted)) 15%,transparent);color:var(--isl,var(--muted));}
.ip-go{margin-left:auto;font-size:12px;font-weight:700;color:var(--sea-link);white-space:nowrap;}
[data-theme="classic"] .ip-card{background:var(--surface);box-shadow:inset 0 4px 0 var(--isl),var(--shadow-chunky);}
[data-theme="classic"] .ip-card:hover,[data-theme="classic"] .ip-card:focus-visible{box-shadow:inset 0 4px 0 var(--isl),var(--shadow-lift);}
[data-theme="classic"] .ip-pin{width:52px;height:52px;border-width:5px;box-shadow:none;}
[data-theme="classic"] .ip-pin i{border-color:var(--navy);}
[data-theme="classic"] .ip-tier{background:var(--tier);color:var(--navy);border:0;}
[data-theme="classic"] .ip-ind{background:color-mix(in srgb,var(--isl) 18%,#fff);color:var(--ink);}
@media (prefers-reduced-motion:reduce){.ip-card{transition:none;}}
`;
