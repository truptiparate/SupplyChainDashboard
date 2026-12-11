/* Design tokens — the one place colours, type, radii, shadows and motion are defined.
   See .claude/skills/fib-frontend/SKILL.md.

   Design brief
   - Audience: students exploring real supply chain cases. Tone: credible, a little thrilling.
   Two themes, switched by the toggle in the top bar (data-theme on .fib-app, saved in localStorage):
   - "future" (default): a supply chain "command center". Deep space-navy surfaces, a faint HUD grid,
     hairline borders that light up cyan on focus/hover, neon meaning colours used sparingly.
     The original sea chart survives as an alternative map view with its own bright palette.
   - "classic": the original nautical expedition chart (light paper, navy deck, signal yellow,
     Bricolage Grotesque, chunky offset shadows). Same token names, different values, so
     components never branch on the theme except for a few structural touches.
   - Type: Chakra Petch for display (technical, angular), Atkinson Hyperlegible for reading,
     JetBrains Mono for ids, labels and numbers.
   - Signature details (sparingly): corner brackets on panels, glow on the active element,
     mono uppercase HUD labels, numbered section kickers.
   Colours were checked with the dataviz validator on the dark surface (#0D1628).
   Industry and difficulty colours are data, not tokens: they come from
   src/data/industries.js and TIERS in src/data/model.js and are passed in as
   --isl / --tier custom properties. */

const FUTURE = `
  color-scheme:dark;
  /* chrome: the darkest layer (top bar); --navy is also the ink used ON bright accents */
  --navy:#04070F;--navy-2:#0B1324;--navy-line:#22324F;--navy-text:#D8E6FF;--navy-muted:#8396B8;--chrome-2:#060B17;--chrome-line:.55;
  /* sea (only the sea-chart view and its echoes use these) */
  --sea-1:#8EDDE3;--sea-2:#46B2D0;--sea-3:#2A8DB5;--sea-ink:#7FE3FF;--sea-link:#5FDBFF;
  /* surfaces, darkest to lightest */
  --canvas:#070C18;--surface:#0D1628;--surface-2:#122039;--surface-3:#182A48;
  --sand:#1E3456;            /* panel frame lines */
  --paper:#E8F1FF;           /* light "paper" = text/chips on dark chrome */
  --grid-line:rgba(95,219,255,.045);--stage-glow:rgba(79,216,255,.06);
  --bar-bg:rgba(7,12,24,.92);--crumbs-bg:rgba(13,22,40,.7);--pin-bg:radial-gradient(circle at 50% 40%,#182A48,#04070F);
  /* text */
  --ink:#E8F1FF;--muted:#93A6C4;--faint:#64789A;
  --hairline:#1A2844;--hairline-strong:#2A3E63;
  /* signal (focus, active, primary action) + meaning */
  --signal:#4FD8FF;--signal-tint:rgba(79,216,255,.12);--signal-ink:#9BEBFF;--glow:rgba(79,216,255,.35);
  --accent-2:#9B8CFF;
  --disruption:#FF5C7A;--disruption-tint:rgba(255,92,122,.13);--disruption-ink:#FF9BAD;
  --improvement:#14A5A0;--improvement-tint:rgba(20,165,160,.16);--improvement-ink:#62E0D4;
  --info:#3D93DB;--info-tint:rgba(61,147,219,.15);--info-ink:#94CBFF;
  --strain:#F0A43C;--strain-tint:rgba(240,164,60,.14);--strain-ink:#FFCB7E;
  /* route diagram + comic stage */
  --flow:var(--signal);--rail:#1C3354;--rail-thin:#4A3A1E;--rail-boost:#0F4A4C;--comic-stage:#0B1324;
  /* legacy names used across App.jsx, mapped onto the palette */
  --focus:var(--signal);--accent-yellow:var(--signal);--accent-yellow-tint:var(--signal-tint);
  /* type */
  --font-display:'Chakra Petch','Bahnschrift','Segoe UI',system-ui,sans-serif;
  --font-body:'Atkinson Hyperlegible','Segoe UI',system-ui,sans-serif;
  --font-mono:'JetBrains Mono',ui-monospace,Menlo,monospace;
  /* shape */
  --r-sm:6px;--r-md:10px;--r-lg:14px;--r-pill:999px;
  --shadow-chunky:0 0 0 1px var(--hairline),0 14px 30px -18px rgba(0,0,0,.9);
  --shadow-lift:0 0 0 1px rgba(79,216,255,.55),0 0 26px -6px var(--glow),0 20px 40px -18px rgba(0,0,0,.9);
  --shadow-float:0 24px 60px -20px rgba(0,0,0,.85);
  /* motion */
  --ease:cubic-bezier(.2,.8,.3,1);--t-fast:.15s;--t-med:.25s;
  --focus-ring:0 0 0 3px var(--signal);
`;

const CLASSIC = `
  color-scheme:light;
  --navy:#0E2A3B;--navy-2:#173C52;--navy-line:#2F6683;--navy-text:#E2F0F7;--navy-muted:#9DC0D4;--chrome-2:#0B2332;--chrome-line:0;
  --sea-1:#8EDDE3;--sea-2:#46B2D0;--sea-3:#2A8DB5;--sea-ink:#0E4A66;--sea-link:#1D7FA3;
  --canvas:#F6F3EA;--surface:#FFFFFF;--surface-2:#FFFFFF;--surface-3:#F1EEE4;
  --sand:#F1E3BE;--paper:#FFFDF8;
  --grid-line:rgba(14,74,102,.045);--stage-glow:transparent;
  --bar-bg:var(--canvas);--crumbs-bg:rgba(255,253,248,.72);--pin-bg:var(--navy);
  --ink:#0E2A3B;--muted:#4E6472;--faint:#7A8D97;
  --hairline:#E3DED0;--hairline-strong:#CFC8B5;
  --signal:#FFC83D;--signal-tint:#FFF3CF;--signal-ink:#8A5A00;--glow:rgba(255,200,61,.45);
  --accent-2:#B07AD9;
  --disruption:#E3553D;--disruption-tint:#FCE4E0;--disruption-ink:#A8321F;
  --improvement:#1E9E8A;--improvement-tint:#DCF3EE;--improvement-ink:#0F6B5C;
  --info:#4FA8F0;--info-tint:#E1F0FC;--info-ink:#215D8C;
  --strain:#E3A93B;--strain-tint:#FDF4E1;--strain-ink:#8A5A00;
  --flow:#2F8F7E;--rail:#CFE5E0;--rail-thin:#F5DFB1;--rail-boost:#BFE8DD;--comic-stage:#EFEDE6;
  --focus:var(--navy);
  --font-display:'Bricolage Grotesque','Trebuchet MS',system-ui,sans-serif;
  --r-sm:8px;--r-md:14px;--r-lg:20px;
  --shadow-chunky:0 5px 0 rgba(14,74,102,.22);
  --shadow-lift:0 14px 28px rgba(14,74,102,.22);
  --shadow-float:0 20px 50px rgba(7,30,44,.28);
`;

export const TOKENS = `
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=JetBrains+Mono:wght@500;700&display=swap');

/* the network map is always "future": it sets the dark values on itself, which beat inherited ones */
.fib-app,.fib-app .nw-stage{${FUTURE}}
.fib-app[data-theme="classic"]{${CLASSIC}}

/* shared primitives */
.fib-app :focus-visible{outline:2px solid var(--signal);outline-offset:2px;}
.fib-app[data-theme="classic"] :focus-visible{outline-width:3px;}
.fib-app .kicker{font-family:var(--font-mono);font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);}
.fib-app ::selection{background:rgba(79,216,255,.35);color:#fff;}
.fib-app[data-theme="classic"] ::selection{background:var(--signal-tint);color:var(--ink);}
.fib-app ::-webkit-scrollbar{width:10px;height:10px;}
.fib-app ::-webkit-scrollbar-thumb{background:var(--hairline-strong);border-radius:10px;border:2px solid var(--canvas);}
.fib-app ::-webkit-scrollbar-track{background:transparent;}
/* HUD corner brackets: add class="hud" to a positioned panel (future theme only) */
.fib-app .hud{position:relative;}
.fib-app .hud::after{content:"";position:absolute;inset:-1px;pointer-events:none;border-radius:inherit;
  background:
    linear-gradient(var(--signal),var(--signal)) top left/12px 1.5px,linear-gradient(var(--signal),var(--signal)) top left/1.5px 12px,
    linear-gradient(var(--signal),var(--signal)) bottom right/12px 1.5px,linear-gradient(var(--signal),var(--signal)) bottom right/1.5px 12px;
  background-repeat:no-repeat;opacity:.55;}
.fib-app[data-theme="classic"] .hud::after{display:none;}
@media (prefers-reduced-motion:reduce){
  .fib-app *,.fib-app *::before,.fib-app *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important;}
}
`;
