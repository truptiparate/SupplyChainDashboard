import Icon from "./Icon.jsx";
import { TIERS } from "../data/model.js";
import { hasFilters } from "../lib/filter.js";

/* The persistent top bar: brand, Board | Network | Sea | List switch, search, and (on the home
   views) the filter row. Everything it changes goes through the URL, so the
   links below are plain anchors and Back/Forward just work. */

const MOODLE_URL = "https://moodle.hof-university.de/course/view.php?id=7457";

export default function TopBar({ theme, onTheme, industries, shown, total, view, onHome, f, hrefTo, playHref, playing, onSearch, onFilter, showFilters }) {
  const indOptions = [...industries].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <header className="tb-wrap">
      <div className="tb">
        <a className="tb-brand" href={hrefTo({ view: null })}>
          <span className="tb-name">Future Industry in a Box</span>
          <span className="tb-tag">We make supply chain easy to learn.</span>
        </a>

        <nav className="tb-views" aria-label="Views">
          <a href={hrefTo({ view: null })} aria-current={onHome && view === "board" ? "page" : undefined}>Board</a>
          <a href={hrefTo({ view: "network" })} aria-current={onHome && view === "network" ? "page" : undefined}>Network</a>
          <a href={hrefTo({ view: "map" })} aria-current={onHome && view === "map" ? "page" : undefined}>Sea</a>
          <a href={hrefTo({ view: "browse" })} aria-current={onHome && view === "browse" ? "page" : undefined}>List</a>
        </nav>
        {/* the Chain Reaction board game; carries the current filters so they can pick the cases */}
        <a className="tb-play" href={playHref} aria-current={playing ? "page" : undefined}>
          <Icon name="play" size={12} /> Play
        </a>

        <form className="tb-search" role="search" onSubmit={(e) => e.preventDefault()}>
          <Icon name="search" size={15} />
          <input
            type="search"
            value={f.q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search cases, brands, industries…"
            aria-label="Search cases"
          />
        </form>

        <nav className="tb-links">
          <span className="help-wrap">
            <a href="#/" onClick={(e) => e.preventDefault()} aria-describedby="help-wip-tip">Help</a>
            <span className="wip-tip" id="help-wip-tip" role="tooltip">
              <span className="wip-emoji" aria-hidden="true">🐣</span>
              <strong>Lead time: a little longer!</strong> This hasn't shipped yet. We're working through the backlog, promise.
            </span>
          </span>
          <span className="help-wrap">
            <a href={MOODLE_URL} target="_blank" rel="noopener noreferrer" aria-describedby="about-hi-tip">About us</a>
            <span className="wip-tip tip-green" id="about-hi-tip" role="tooltip">
              <span className="wip-emoji" aria-hidden="true">👋</span>
              <strong>Come say hi on Moodle!</strong>
            </span>
          </span>
          <button type="button" className="tb-theme" role="switch" aria-checked={theme === "future"} onClick={onTheme}
            title={theme === "future" ? "Switch to the classic look" : "Switch to the futuristic look"}>
            <span className="tb-theme-track" aria-hidden="true"><span className="tb-theme-knob">{theme === "future" ? "✦" : "⚓"}</span></span>
            <span className="tb-theme-label">{theme === "future" ? "Futuristic" : "Classic"}</span>
          </button>
        </nav>
      </div>

      {showFilters && (
        <div className="tb-filters">
          <span className="tb-label">Difficulty</span>
          <button className={`pill ${f.tier == null ? "active" : ""}`} onClick={() => onFilter({ tier: null })}>All</button>
          {TIERS.map((t, i) => (
            <button
              key={t.name}
              className={`pill ${f.tier === i ? "active" : ""}`}
              style={f.tier === i ? { background: t.hex, borderColor: t.hex, color: "var(--navy)" } : undefined}
              onClick={() => onFilter({ tier: f.tier === i ? null : i })}
              aria-pressed={f.tier === i}
            >
              <span className="pill-sig" style={{ color: f.tier === i ? "var(--navy)" : t.hex }}>
                {[0, 1, 2, 3].map((b) => <i key={b} className={b <= i ? "on" : ""} style={{ height: 3 + b * 3 }} />)}
              </span>
              {t.name}
            </button>
          ))}

          <span className="tb-sep" aria-hidden="true" />
          <span className="tb-label">Type</span>
          {[["disruption", "Disruption"], ["improvement", "Improvement"]].map(([v, label]) => (
            <button key={v} className={`pill ${f.nature === v ? "active" : ""}`} aria-pressed={f.nature === v}
              onClick={() => onFilter({ nature: f.nature === v ? null : v })}>{label}</button>
          ))}

          <span className="tb-sep" aria-hidden="true" />
          <label className="tb-label" htmlFor="tb-ind">Industry</label>
          <select id="tb-ind" className="tb-select" value={f.ind || ""} onChange={(e) => onFilter({ ind: e.target.value || null })}>
            <option value="">All industries</option>
            {indOptions.map((g) => <option key={g.name} value={g.name}>{g.name} ({g.cases.length})</option>)}
          </select>

          <span className="tb-result" aria-live="polite">
            {[
              f.q && ["q", `“${f.q}”`],
              f.tier != null && ["tier", TIERS[f.tier]?.name],
              f.nature && ["nature", f.nature === "improvement" ? "Improvement" : "Disruption"],
              f.ind && ["ind", f.ind],
            ].filter(Boolean).map(([k, label]) => (
              <button key={k} className="tb-chip" onClick={() => onFilter({ [k]: null })} aria-label={`Remove filter ${label}`}>
                {label} <span aria-hidden="true">✕</span>
              </button>
            ))}
            <span className="tb-n">{shown !== total ? `${shown} of ${total}` : `${total}`} cases</span>
            {hasFilters(f) && (
              <button className="tb-clear" onClick={() => onFilter({ tier: null, nature: null, ind: null, q: null })}>Clear all</button>
            )}
          </span>
        </div>
      )}
      <style>{TOPBAR_CSS}</style>
    </header>
  );
}

const TOPBAR_CSS = `
.tb-wrap{background:linear-gradient(180deg,var(--navy),var(--chrome-2));flex-shrink:0;position:relative;z-index:20;border-bottom:1px solid var(--hairline);box-shadow:0 10px 30px -18px rgba(79,216,255,.25);}
.tb-wrap::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,var(--signal) 30%,var(--accent-2) 70%,transparent);opacity:var(--chrome-line);}
.tb-theme{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:12.5px;font-weight:700;color:var(--navy-text);background:var(--navy-2);border:1.5px solid var(--navy-line);border-radius:var(--r-pill);padding:4px 12px 4px 4px;cursor:pointer;transition:border-color var(--t-fast);}
.tb-theme:hover{border-color:var(--signal);}
.tb-theme-track{position:relative;width:38px;height:22px;border-radius:999px;background:var(--navy);border:1px solid var(--navy-line);}
.tb-theme-knob{position:absolute;top:1px;left:1px;width:18px;height:18px;border-radius:50%;background:var(--signal);color:var(--navy);font-size:10px;line-height:18px;text-align:center;transition:transform var(--t-med) var(--ease);}
.tb-theme[aria-checked="true"] .tb-theme-knob{transform:translateX(16px);box-shadow:0 0 10px var(--glow);}
[data-theme="classic"] .tb-name{font-weight:800;letter-spacing:-0.01em;}
[data-theme="classic"] .tb-name::before{display:none;}
.tb{display:flex;align-items:center;gap:22px;max-width:1280px;margin:0 auto;padding:12px 32px;}
.tb-brand{display:flex;flex-direction:column;gap:1px;text-decoration:none;flex-shrink:0;border-radius:8px;}
.tb-name{font-family:var(--font-display);font-size:19px;font-weight:700;letter-spacing:.01em;color:var(--paper);line-height:1.1;}
.tb-name::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--signal);box-shadow:0 0 10px var(--signal);margin-right:9px;vertical-align:2px;}
.tb-tag{font-size:11.5px;color:var(--navy-muted);}
.tb-views{display:flex;gap:4px;background:var(--navy-2);border-radius:999px;padding:3px;flex-shrink:0;}
.tb-views a{font-size:13px;font-weight:700;color:var(--navy-text);text-decoration:none;padding:6px 16px;border-radius:999px;transition:background .15s,color .15s;}
.tb-views a:hover{color:var(--surface);}
.tb-views a[aria-current="page"]{background:var(--signal);color:var(--navy);box-shadow:0 0 16px -4px var(--glow);}
.tb-play{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;font-size:13px;font-weight:700;text-decoration:none;color:var(--signal);border:1.5px solid var(--signal);border-radius:var(--r-pill);padding:5px 14px 5px 11px;transition:background var(--t-fast),color var(--t-fast),box-shadow var(--t-fast);}
.tb-play svg{fill:currentColor;}
.tb-play:hover,.tb-play[aria-current="page"]{background:var(--signal);color:var(--navy);box-shadow:0 0 16px -4px var(--glow);}
.tb-search{flex:1;min-width:140px;max-width:460px;display:flex;align-items:center;gap:8px;background:var(--navy-2);border:1.5px solid var(--navy-line);border-radius:999px;padding:0 14px;color:var(--navy-muted);transition:border-color .15s;}
.tb-search:focus-within{border-color:var(--signal);}
.tb-search input{flex:1;min-width:0;background:none;border:0;outline:0;color:var(--paper);font:inherit;font-size:13.5px;padding:9px 0;}
.tb-search input::placeholder{color:var(--navy-muted);}
.tb-links{display:flex;align-items:center;gap:18px;margin-left:auto;}
.tb-links a{font-size:13.5px;color:var(--navy-text);text-decoration:none;font-weight:500;padding-bottom:2px;border-bottom:1.5px solid transparent;transition:border-color .15s;}
.tb-links a:hover{border-bottom-color:var(--navy-text);}
.tb a:focus-visible,.tb-filters button:focus-visible,.tb-select:focus-visible{outline:3px solid var(--signal);outline-offset:2px;}
.tb-filters{max-width:1280px;margin:0 auto;padding:2px 32px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
.tb-label{font-family:var(--font-mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--navy-muted);margin-right:2px;}
.tb-sep{width:1px;height:20px;background:var(--navy-line);margin:0 8px;}
.tb-select{font:inherit;font-size:13px;color:var(--paper);background:var(--navy-2);border:1.5px solid var(--navy-line);border-radius:999px;padding:6px 12px;cursor:pointer;max-width:210px;}
.tb-select option{color:var(--ink);background:var(--surface);}
.tb-result{margin-left:auto;font-size:12.5px;color:var(--navy-muted);display:flex;align-items:center;gap:10px;}
.tb-chip{font:inherit;font-size:12px;font-weight:700;color:var(--navy);background:var(--paper);border:0;border-radius:var(--r-pill);padding:4px 10px;cursor:pointer;display:inline-flex;gap:6px;align-items:center;}
.tb-chip span{opacity:.55;font-size:10px;}
.tb-chip:hover span{opacity:1;}
.tb-n{white-space:nowrap;}
.tb-clear{font:inherit;font-size:12px;font-weight:700;color:var(--navy);background:var(--signal);border:0;border-radius:999px;padding:4px 12px;cursor:pointer;}
.tb-filters .pill{padding:5px 12px;font-size:12.5px;}
@media (max-width:900px){.tb{flex-wrap:wrap;gap:10px 14px;padding:10px 16px;}.tb-search{order:5;flex-basis:100%;max-width:none;}.tb-filters{padding:2px 16px 10px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;}.tb-filters>*{flex-shrink:0;}.tb-sep{display:none;}.tb-result{display:none;}}
@media (max-width:520px){.tb-tag{display:none;}.tb-links .help-wrap{display:none;}.tb-theme-label{display:none;}.tb-theme{padding-right:4px;}}
`;
