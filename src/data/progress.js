/* =====================================================================
   Which islands a student has opened, kept in this browser only
   (localStorage) — there are no accounts. The sea chart covers islands
   nobody has opened yet in mist; the mist clears for good on the first
   visit.
   ===================================================================== */

const KEY = "fib-islands-v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
let visited = load();

export function islandVisited(name) {
  return !!visited[name];
}
export function markIslandVisited(name) {
  if (visited[name]) return;
  visited = { ...visited, [name]: true };
  try { localStorage.setItem(KEY, JSON.stringify(visited)); } catch { /* private mode etc. */ }
}
