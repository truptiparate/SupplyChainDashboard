import { TIERS } from "../data/model.js";
import Icon from "./Icon.jsx";

/* =====================================================================
   Help page — opened from "Help" in the top bar. Explains how to use
   ChainQuest, says plainly that the comic artwork was made with AI, and
   links to the feedback form.
   ===================================================================== */

// Paste the feedback form's link here. While it's empty the button shows
// "Form link coming soon" instead of linking anywhere.
export const FEEDBACK_URL = "";

function Marker({ kind }) {
  const dis = kind === "dis";
  return (
    <svg className="hp-marker" viewBox="-10 -10 20 20" aria-hidden="true">
      <circle r="8" fill={dis ? "#E3553D" : "#1E9E8A"} stroke="#0E2A3B" strokeWidth="2" />
      <path d={dis ? "M0,-4 V1 M0,3.6 V3.7" : "M-3.5,1.5 L0,-2.5 L3.5,1.5"} stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
function Dot({ hex }) {
  return (
    <svg className="hp-dot" viewBox="-10 -10 20 20" aria-hidden="true">
      <circle r="6.5" fill="#0E2A3B" stroke={hex} strokeWidth="3.6" />
    </svg>
  );
}

const STEPS = [
  { icon: "compass", title: "Pick an island", text: "Each island is an industry. Click one to sail there and zoom in." },
  { icon: "route", title: "Dock at a port", text: "Each port on the island is one real case. Click it to open the case." },
  { icon: "bulb", title: "Work through the case", text: "Read the comic, check the numbers, make your call, then follow the flow." },
];

const SECTIONS = [
  { icon: "speech", name: "Comic", text: "The story in pictures. Use the arrows or ← → keys, or open a panel full screen." },
  { icon: "zap", name: "The damage in numbers", text: "Four headline numbers that show how big the problem was (for improvement cases: \"The payoff in numbers\")." },
  { icon: "route", name: "Follow the flow", text: "The supply chain as a flow diagram. Step through it with Next (or the ← → keys) to watch the problem spread stop by stop, then see how the company responded; tap a stop for details." },
  { icon: "bulb", name: "Alarm! What do you do first?", text: "Pick the move you think scored highest. Your first guess counts; you can try again. (Improvement cases ask \"Which move would you back?\")" },
  { icon: "sliders", name: "Decision lab", text: "Every option the company had, with how each one rates on cost, risk, speed and more." },
  { icon: "file", name: "Case file", text: "The full write-up, scores and normal operating conditions, for when you want every detail." },
];

const TOWN = [
  { icon: "play", page: "", name: "Levels", text: "Nine short levels, from \"where does a burger start?\" to a town that survives a storm. Play them in any order." },
  { icon: "sliders", page: "/free", name: "Free play", text: "Break anything you like, take a protection away or give it back, and see what the town does." },
  { icon: "screen", page: "/watch", name: "Just watch", text: "The levels play by themselves, slowly enough to read. Handy on a projector in class." },
  { icon: "layers", page: "/cards", name: "All ideas on one page", text: "The nine ideas with a picture and a real case each. You can print it." },
];

const TOC = [
  ["hp-start", "Getting started"], ["hp-map", "Reading the map"], ["hp-case", "Inside a case"], ["hp-town", "Chain Town"],
  ["hp-keys", "Keyboard"], ["hp-ai", "About the comics"], ["hp-feedback", "Feedback"],
];

const KEYS = [
  [["Tab"], "Move between islands and ports"],
  [["Enter"], "Open the island or case you're on"],
  [["Esc"], "Zoom back out to all islands"],
  [["←", "→"], "Turn comic panels"],
  [["O"], "Whole comic page at once"],
  [["Tab", "Enter"], "Chain Town: move between the buttons and choose"],
];

export default function HelpPage({ onBack }) {
  return (
    <div className="hp">
      <div className="hero-sea">
        <div className="hero-inner">
          <button className="back-pill" onClick={onBack}>
            <Icon name="arrowLeft" size={14} /> Back
          </button>
          <div className="hero-card">
            <div className="hero-badge" style={{ background: "#FFF1C7" }}>
              <Icon name="compass" size={28} color="#A2720C" />
            </div>
            <div className="hero-main">
              <h1 className="hero-title">How to use ChainQuest</h1>
              <p className="hero-sub">
                ChainQuest is a library of real supply chain stories: things that broke, and changes that paid off.
                Here's how to find your way around, and how to tell us what you think.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="detail hp-body">
        <nav className="hp-toc" aria-label="On this page">
          {TOC.map(([id, label]) => (
            <a key={id} href={"#" + id} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
              {label}
            </a>
          ))}
        </nav>

        <section id="hp-start" className="hp-sec">
          <h2>Getting started</h2>
          <ol className="hp-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="hp-step">
                <span className="hp-step-n">{i + 1}</span>
                <Icon name={s.icon} size={20} />
                <b>{s.title}</b>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="hp-map" className="hp-sec">
          <h2>Reading the map</h2>
          <div className="hp-grid">
            <div className="hp-card">
              <h3>Islands and ports</h3>
              <ul className="hp-list">
                <li><span className="hp-ico"><Icon name="layers" size={16} /></span><span><b>Island</b> = one industry, like Automotive or Food.</span></li>
                <li><span className="hp-ico"><span className="hp-badge">4</span></span><span><b>The number</b> on an island is how many cases it holds.</span></li>
                <li><span className="hp-ico"><span className="hp-q">?</span></span><span><b>Mist</b> covers islands you haven't opened yet. It clears the first time you visit.</span></li>
                <li><span className="hp-ico"><Marker kind="dis" /></span><span><b>Red !</b> on a port: a <b>disruption</b>, something broke and the company had to respond.</span></li>
                <li><span className="hp-ico"><Marker kind="imp" /></span><span><b>Green ↑</b> on a port: an <b>improvement</b>, a change made on purpose to work better.</span></li>
              </ul>
            </div>
            <div className="hp-card">
              <h3>Difficulty</h3>
              <p className="hp-muted">Each case dot and port is ringed in its difficulty colour. Start easy and work up.</p>
              <ul className="hp-list">
                {TIERS.map((t, i) => (
                  <li key={t.name}>
                    <span className="hp-ico"><Dot hex={t.hex} /></span>
                    <span><b>{t.name}</b>{[" — fewer options and steps, a good first case", " — more moving parts", " — more options, and closer calls between them", " — the most options and steps"][i]}</span>
                  </li>
                ))}
              </ul>
              <p className="hp-muted">
                Open <b>Menu</b> (top right) to show only one difficulty, or switch to the <b>Logbook</b>, a plain list of every case.
              </p>
            </div>
          </div>
        </section>

        <section id="hp-case" className="hp-sec">
          <h2>Inside a case</h2>
          <p className="hp-muted">Every case page has the same sections, in this order. Use the bar at the top to jump between them.</p>
          <div className="hp-sections">
            {SECTIONS.map((s) => (
              <div key={s.name} className="hp-secrow">
                <span className="hp-secico"><Icon name={s.icon} size={18} /></span>
                <div><b>{s.name}</b><p>{s.text}</p></div>
              </div>
            ))}
          </div>
          <p className="hp-muted">
            <b>Did you know?</b> cards pop up with a short supply chain fact and the idea it teaches. "See it happen" takes you to a case where it happened.
          </p>
        </section>

        <section id="hp-town" className="hp-sec">
          <h2>Chain Town, the game</h2>
          <p className="hp-muted">
            A small 3D town that shows how a supply chain works. You don't need to know any case, and there are no points and no
            clock. Each level takes a minute or two: watch what happens, guess what comes next, see it, fix it, and learn its name.
          </p>
          <div className="hp-sections">
            {TOWN.map((s) => (
              <a key={s.name} className="hp-secrow hp-townrow" href={`#/town${s.page}`}>
                <span className="hp-secico"><Icon name={s.icon} size={18} /></span>
                <div><b>{s.name}</b><p>{s.text}</p></div>
              </a>
            ))}
          </div>
          <p className="hp-muted">
            <b>Live view</b> turns the town into a glowing map. It shows the digital side of a supply chain, and every level adds one tool to it.
            Without 3D graphics in your browser, the same town is drawn flat. Sound is off until you switch it on.
          </p>
        </section>

        <section id="hp-keys" className="hp-sec">
          <h2>Keyboard</h2>
          <div className="hp-keys">
            {KEYS.map(([ks, what]) => (
              <div key={what} className="hp-keyrow">
                <span>{ks.map((k) => <kbd key={k}>{k}</kbd>)}</span>
                <span>{what}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="hp-ai" className="hp-sec">
          <div className="hp-ai">
            <span className="hp-ai-ico"><Icon name="image" size={24} /></span>
            <div>
              <h2>About the comics: made with AI</h2>
              <p>
                The comic artwork was created with the help of AI image tools, based on each case's write-up. AI pictures
                can simplify events or get small details wrong, such as logos, faces, places or numbers.
              </p>
              <p>
                Treat the comic as a way into the story, not as evidence. For facts and figures, use the sections{" "}
                <b>The damage in numbers</b>, <b>Decision lab</b> and <b>Case file</b>, which come from researched sources.
              </p>
              <p className="hp-muted">Cases without finished artwork show simple placeholder panels made from the case data.</p>
            </div>
          </div>
        </section>

        <section id="hp-feedback" className="hp-sec">
          <div className="hp-feedback">
            <div>
              <h2>Tell us what you think</h2>
              <p>
                Something confusing, a bug, a case you'd like to see, or an idea? It takes a couple of minutes and helps us improve ChainQuest.
              </p>
            </div>
            {FEEDBACK_URL ? (
              <a className="hp-btn" href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
                Give feedback <Icon name="arrowRight" size={15} />
              </a>
            ) : (
              <span className="hp-btn off" aria-disabled="true">Form link coming soon</span>
            )}
          </div>
          <p className="hp-muted hp-note">
            Your progress (opened islands and finished Chain Town levels) is saved in this browser only. There are no accounts, and your progress isn't sent anywhere.
          </p>
        </section>
      </div>
    </div>
  );
}

export const HELP_CSS = `
.hp-body{display:flex;flex-direction:column;gap:8px;}
.hp-toc{display:flex;flex-wrap:wrap;gap:6px;padding:14px 0 4px;}
.hp-toc a{font-size:13px;font-weight:700;color:var(--muted);text-decoration:none;padding:6px 12px;border-radius:999px;border:1.5px solid var(--hairline);background:var(--surface);}
.hp-toc a:hover{color:var(--ink);border-color:var(--ink);}
.hp-sec{padding:26px 0 4px;scroll-margin-top:12px;}
.hp-sec h2{font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:22px;margin:0 0 12px;letter-spacing:-0.01em;}
.hp-sec h3{font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:16px;margin:0 0 10px;}
.hp-muted{color:var(--muted);font-size:14px;line-height:1.55;margin:10px 0 0;}
.hp-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;}
.hp-step{position:relative;background:var(--surface);border:1.5px solid var(--hairline);border-radius:16px;padding:18px 18px 16px;display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.5;color:var(--muted);}
.hp-step b{color:var(--ink);font-size:15.5px;font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;}
.hp-step svg{color:#2A8DB5;}
.hp-step-n{position:absolute;top:14px;right:16px;font-family:'JetBrains Mono',ui-monospace,monospace;font-weight:700;font-size:12px;color:#fff;background:#0E2A3B;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;}
.hp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
.hp-card{background:var(--surface);border:1.5px solid var(--hairline);border-radius:16px;padding:18px;}
.hp-townrow{color:inherit;text-decoration:none;}
.hp-townrow:hover b{text-decoration:underline;}
.hp-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.45;}
.hp-list li{display:grid;grid-template-columns:30px minmax(0,1fr);gap:10px;align-items:center;}
.hp-ico{width:30px;height:30px;border-radius:9px;background:#E6F6F8;display:grid;place-items:center;color:#0E2A3B;}
.hp-marker,.hp-dot{width:22px;height:22px;}
.hp-badge{width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid #0E2A3B;font:700 11px 'JetBrains Mono',monospace;display:grid;place-items:center;}
.hp-q{width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid #0E2A3B;font:800 13px 'Bricolage Grotesque',sans-serif;display:grid;place-items:center;}
.hp-sections{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
.hp-secrow{display:flex;gap:12px;background:var(--surface);border:1.5px solid var(--hairline);border-radius:14px;padding:14px 16px;}
.hp-secrow b{font-size:14.5px;}
.hp-secrow p{margin:3px 0 0;font-size:13.5px;line-height:1.5;color:var(--muted);}
.hp-secico{width:34px;height:34px;border-radius:10px;background:#0E2A3B;color:#FFC83D;display:grid;place-items:center;flex-shrink:0;}
.hp-keys{background:var(--surface);border:1.5px solid var(--hairline);border-radius:16px;padding:6px 18px;max-width:560px;}
.hp-keyrow{display:grid;grid-template-columns:110px minmax(0,1fr);gap:12px;align-items:center;padding:9px 0;font-size:14px;border-bottom:1px solid var(--hairline);}
.hp-keyrow:last-child{border-bottom:none;}
.hp-keyrow kbd{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;background:var(--canvas);border:1.5px solid var(--hairline);border-bottom-width:3px;border-radius:6px;padding:2px 7px;margin-right:4px;}
.hp-ai{display:flex;gap:16px;background:#FFF6DC;border:1.5px solid #F0D58A;border-radius:18px;padding:20px 22px;}
.hp-ai h2{margin-bottom:8px;}
.hp-ai p{margin:0 0 8px;font-size:14.5px;line-height:1.6;max-width:75ch;}
.hp-ai-ico{width:46px;height:46px;border-radius:13px;background:#FFC83D;color:#0E2A3B;display:grid;place-items:center;flex-shrink:0;}
.hp-feedback{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;background:#0E2A3B;color:#E2F0F7;border-radius:18px;padding:22px 24px;}
.hp-feedback h2{color:#fff;margin-bottom:6px;}
.hp-feedback p{margin:0;font-size:14.5px;line-height:1.55;max-width:60ch;color:#B6D0DC;}
.hp-btn{display:inline-flex;align-items:center;gap:8px;background:#FFC83D;color:#0E2A3B;font-weight:700;font-size:15px;padding:12px 18px;border-radius:12px;text-decoration:none;box-shadow:0 3px 0 #B98A10;white-space:nowrap;}
.hp-btn:hover{background:#FFD45E;}
.hp-btn.off{background:#244A5F;color:#9DC0D4;box-shadow:none;cursor:default;}
.hp-note{font-size:13px;}
@media (max-width:860px){ .hp-steps,.hp-grid,.hp-sections{grid-template-columns:minmax(0,1fr);} }
`;
