/* Industry verticals: one colour + icon each ----------------
   One entry per vertical produced by the extraction pipeline. `match` catches the
   free-text variants that show up in cases.json ("Automotive; Tier-1 supplier",
   "Fashion/Apparel", "Pharmaceuticals"…) so a case still lands on its vertical
   even when the string isn't an exact label. Add a vertical by adding a row here
   — nothing else needs to change.
   Moved out of App.jsx in the UI-rework scaffolding so the sea chart / voyage
   page components can share the same taxonomy instead of redefining it. */
export const VERTICALS = [
  { name: "Automotive",  fg: "#C2410C", bg: "#FDEDE3", deep: "#F6C39E", island: "#E9A04A", icon: "car",
    match: ["automotive", "auto", "vehicle", "mobility", "tier-1", "oem"] },
  { name: "Aviation",    fg: "#0E7490", bg: "#DEF1F6", deep: "#9AD5E4", island: "#5AAFDC", icon: "plane",
    match: ["aviation", "aerospace", "airline", "aircraft", "air cargo", "airport"] },
  { name: "Chemicals",   fg: "#047857", bg: "#DFF3EA", deep: "#9BD9BF", island: "#8DBE52", icon: "flask",
    match: ["chemical", "petrochem", "polymer", "specialty chem", "fertiliz", "fertiliser"] },
  { name: "Electronics", fg: "#6D28D9", bg: "#EDE6FD", deep: "#C4B0F7", island: "#DE6E98", icon: "cpu",
    match: ["electronic", "semiconductor", "chip", "component", "hardware", "telecom", "computer"] },
  { name: "Food",        fg: "#3F6212", bg: "#EFF6DE", deep: "#C5E29A", island: "#C4975A", icon: "utensils",
    match: ["food", "beverage", "agri", "dairy", "grocery", "fmcg", "cpg"] },
  { name: "Healthcare",  fg: "#BE123C", bg: "#FCE4E9", deep: "#F4AABC", island: "#E57A6E", icon: "heartPulse",
    match: ["health", "pharma", "medic", "hospital", "biotech", "vaccine", "life science"] },
  { name: "Logistics",   fg: "#1D4ED8", bg: "#E4EAFD", deep: "#B0C3F8", island: "#7A83E3", icon: "truck",
    match: ["logistic", "shipping", "transport", "freight", "port", "courier", "maritime", "warehous", "3pl"] },
  { name: "Mining",      fg: "#8A5206", bg: "#FBF2DC", deep: "#EBD08A", island: "#9C9284", icon: "mountain",
    match: ["mining", "metal", "steel", "ore", "mineral", "extraction", "raw material", "oil", "gas", "energy"] },
  { name: "Retail",      fg: "#A21CAF", bg: "#F9E4FB", deep: "#EAAEF0", island: "#B07AD9", icon: "cart",
    match: ["retail", "fashion", "apparel", "textile", "consumer", "commerce", "e-commerce"] },
];
export const FALLBACK_STYLE = { name: "Other", bg: "#F1F1EE", fg: "#5C6D70", deep: "#D2CFC3", island: "#A8A79C", icon: "layers" };

export function primaryIndustry(c) {
  return String(c.industry || "").split(";")[0].split("/")[0].trim() || "Other";
}
// Exact label first (the pill list uses canonical names), then keyword fallback.
export function styleForText(text) {
  const s = String(text || "").trim().toLowerCase();
  if (!s) return null;
  return (
    VERTICALS.find((v) => v.name.toLowerCase() === s) ||
    VERTICALS.find((v) => (v.match || []).some((w) => s.includes(w))) ||
    null
  );
}
export function industryStyle(c) {
  return complete(styleForText(primaryIndustry(c)) || styleForText(c.industry) || FALLBACK_STYLE);
}

/* A row only needs `name` and `match`. Missing colours/icon are generated once from the
   name (a stable hue), so a newly added industry is drawn everywhere without more edits. */
function complete(v) {
  if (v.fg && v.bg && v.deep && v.island && v.icon) return v;
  let x = 2166136261; // FNV-1a, so names that differ by one letter still get far-apart hues
  for (const ch of v.name) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0;
  const h = x % 360;
  v.fg ??= `hsl(${h} 62% 32%)`;
  v.bg ??= `hsl(${h} 70% 94%)`;
  v.deep ??= `hsl(${h} 55% 78%)`;
  v.island ??= `hsl(${h} 50% 62%)`;
  v.icon ??= "layers";
  v.match ??= [];
  return v;
}

export function styleByName(name) {
  return complete(VERTICALS.find((v) => v.name === name) || FALLBACK_STYLE);
}

/* Industries that actually have cases: [{ name, style, cases }], biggest first.
   The board, the map, the top-bar select and the stats all read this one list. */
export function industriesOf(cases) {
  const by = new Map();
  for (const c of cases) {
    const st = industryStyle(c);
    if (!by.has(st.name)) by.set(st.name, { name: st.name, style: st, cases: [] });
    by.get(st.name).cases.push(c);
  }
  return [...by.values()].sort((a, b) => b.cases.length - a.cases.length || a.name.localeCompare(b.name));
}
