import { TIERS, isImprovement } from "../data/model.js";

/* A light overview above the board / industry page: counts plus two proportion bars
   (disruption vs improvement, difficulty mix). Segments are buttons that toggle the
   matching filter. Following the dataviz rules: 2px gaps between segments, rounded ends,
   labels in text ink next to colour swatches (the tier colours are under 3:1 contrast,
   so they never carry meaning alone), and a title tooltip on every segment. */

export function PropBar({ label, segments, onPick, small }) {
  const total = segments.reduce((n, s) => n + s.value, 0) || 1;
  return (
    <div className={`pb${small ? " pb-small" : ""}`}>
      {label && <span className="pb-label">{label}</span>}
      <div className="pb-bar" role={onPick ? "group" : "img"} aria-label={label ? `${label}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}` : undefined}>
        {segments.filter((s) => s.value > 0).map((s) => {
          const title = `${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`;
          const style = { flexGrow: s.value, background: s.color };
          return onPick ? (
            <button key={s.key} type="button" className={`pb-seg${s.active ? " on" : ""}`} style={style} title={title}
              aria-pressed={!!s.active} aria-label={`Filter: ${title}`} onClick={() => onPick(s.key)} />
          ) : (
            <span key={s.key} className="pb-seg" style={style} title={title} />
          );
        })}
      </div>
      {!small && (
        <ul className="pb-legend">
          {segments.map((s) => (
            <li key={s.key} className={s.active ? "on" : ""}><i style={{ background: s.color }} />{s.label} <b>{s.value}</b></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const natureSegments = (list, f) => {
  const imp = list.filter(isImprovement).length;
  return [
    { key: "disruption", label: "Disruption", value: list.length - imp, color: "var(--disruption)", active: f?.nature === "disruption" },
    { key: "improvement", label: "Improvement", value: imp, color: "var(--improvement)", active: f?.nature === "improvement" },
  ];
};
export const tierSegments = (list, f) =>
  TIERS.map((t, i) => ({ key: i, label: t.name, value: list.filter((c) => c.tier === i).length, color: t.hex, active: f?.tier === i }));

export default function StatsStrip({ title, scope, shown, industries, f, onFilter }) {
  const filtered = shown.length !== scope.length;
  return (
    <section className="ss hud" aria-label="Library overview">
      <div className="ss-head">
        <h1>{title}</h1>
        <p>
          <b>{filtered ? `${shown.length} of ${scope.length}` : scope.length}</b> cases
          {industries != null && <> · <b>{industries}</b> industries</>}
        </p>
      </div>
      <PropBar label="Type" segments={natureSegments(shown, f)}
        onPick={(k) => onFilter({ nature: f.nature === k ? null : k })} />
      <PropBar label="Difficulty" segments={tierSegments(shown, f)}
        onPick={(k) => onFilter({ tier: f.tier === k ? null : k })} />
      <style>{STATS_CSS}</style>
    </section>
  );
}

const STATS_CSS = `
.ss{display:grid;grid-template-columns:minmax(220px,1.1fr) 1fr 1.4fr;gap:18px 32px;align-items:end;margin-bottom:22px;padding:18px 22px;background:linear-gradient(160deg,var(--surface-2),var(--surface));border:1px solid var(--hairline);border-radius:var(--r-lg);}
.ss-head h1{margin:0;font-family:var(--font-display);font-size:28px;font-weight:700;letter-spacing:-0.01em;color:var(--ink);}
.ss-head p{margin:2px 0 0;font-size:14px;color:var(--muted);}
.ss-head b{color:var(--ink);font-family:var(--font-mono);}
.pb{display:flex;flex-direction:column;gap:6px;min-width:0;}
.pb-label{font-family:var(--font-mono);font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);}
.pb-bar{display:flex;gap:2px;height:12px;}
.pb-small .pb-bar{height:8px;}
.pb-seg{display:block;min-width:4px;border:0;padding:0;border-radius:2px;}
.pb-seg:first-child{border-radius:4px 2px 2px 4px;}
.pb-seg:last-child{border-radius:2px 4px 4px 2px;}
.pb-seg:only-child{border-radius:4px;}
button.pb-seg{cursor:pointer;transition:transform var(--t-fast) var(--ease),opacity var(--t-fast);}
button.pb-seg:hover{transform:scaleY(1.35);}
.pb-bar:has(.pb-seg.on) .pb-seg:not(.on){opacity:.35;}
.pb-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;padding:0;list-style:none;font-size:12.5px;color:var(--muted);}
.pb-legend li{display:flex;align-items:center;gap:6px;}
.pb-legend li.on{color:var(--ink);font-weight:700;}
.pb-legend i{width:10px;height:10px;border-radius:3px;}
.pb-legend b{font-family:var(--font-mono);color:var(--ink);}
[data-theme="classic"] .ss{background:var(--surface);box-shadow:var(--shadow-chunky);border-color:var(--hairline);}
[data-theme="classic"] .ss-head h1{font-weight:800;}
@media (max-width:900px){.ss{grid-template-columns:1fr;gap:14px;}}
`;
