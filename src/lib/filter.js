import { industryStyle } from "../data/industries.js";
import { isImprovement } from "../data/model.js";

/* Filters, search and sort shared by the board, the map, the List view and industry pages. They are read
   from the URL query (see route.js), so a filtered view can be linked to. */

// focus = the industry zoomed into on the Network view (carried so "Back to all cases" returns to it)
export const FILTER_KEYS = ["view", "tier", "ind", "nature", "q", "sort", "bsort", "focus"];

export function readFilters(params) {
  const tier = params.get("tier");
  return {
    tier: tier === null || tier === "" || Number.isNaN(Number(tier)) ? null : Number(tier),
    ind: params.get("ind") || null,
    nature: params.get("nature") || null, // "improvement" | "disruption"
    q: (params.get("q") || "").trim(),
    sort: params.get("sort") || "",       // "" = workbook order | "name" | "tier"
  };
}

/* Only the keys that describe the list, so they can be carried onto a case link. */
export function filterParams(params) {
  const out = new URLSearchParams();
  FILTER_KEYS.forEach((k) => { if (params.get(k)) out.set(k, params.get(k)); });
  return out;
}

export const hasFilters = (f) => f.tier != null || !!f.ind || !!f.nature || !!f.q;

const haystack = new WeakMap(); // case -> lower-cased searchable text, built once
function textOf(c) {
  let t = haystack.get(c);
  if (t === undefined) {
    t = [c.id, c.name, c.brand_group, c.industry, industryStyle(c).name].filter(Boolean).join(" ").toLowerCase();
    haystack.set(c, t);
  }
  return t;
}

export function applyFilters(cases, f) {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = cases.filter((c) =>
    (f.tier == null || c.tier === f.tier) &&
    (!f.ind || industryStyle(c).name === f.ind) &&
    (!f.nature || (f.nature === "improvement") === isImprovement(c)) &&
    words.every((w) => textOf(c).includes(w))
  );
  if (f.sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
  else if (f.sort === "tier") out.sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id, undefined, { numeric: true }));
  return out;
}
