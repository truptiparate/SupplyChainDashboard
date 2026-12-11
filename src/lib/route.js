import { useMemo, useSyncExternalStore } from "react";

/* Tiny hash router: no library, works from the single-file build and from file://.
     #/                              home (?view= board [default] | network | map (= sea) | browse)
     #/industry/Food                 one industry: its stats and cases
     #/case/FIB-007                  a case
     #/case/FIB-007/sec-impact       a case, scrolled to one section
   Everything the user can set (filters, search, sort) lives in the query part,
   so Back/Forward, refresh and copied links all restore the same screen. */

const EVT = "fib-route";

const read = () => window.location.hash.replace(/^#/, "") || "/";
const subscribe = (cb) => {
  window.addEventListener("hashchange", cb);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener(EVT, cb);
  };
};

export function parseHash(raw) {
  const [path, query = ""] = raw.split("?");
  return {
    segments: path.split("/").filter(Boolean).map(decodeURIComponent),
    params: new URLSearchParams(query),
  };
}

export function buildHash(segments, params) {
  const q = params ? params.toString() : "";
  return `#/${segments.map(encodeURIComponent).join("/")}${q ? `?${q}` : ""}`;
}

/* A copy of `params` with `patch` applied; null / "" removes a key. */
export function withParams(params, patch) {
  const next = new URLSearchParams(params);
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === "") next.delete(k);
    else next.set(k, String(v));
  }
  return next;
}

/* Push a new history entry, or replace the current one (for state that shouldn't
   fill the Back stack, like typing in the search box). */
export function go(hash, { replace = false, state = null } = {}) {
  if (hash === `#${read()}`) return;
  if (replace) window.history.replaceState(state, "", hash);
  else window.history.pushState(state, "", hash);
  window.dispatchEvent(new Event(EVT));
}

export function useRoute() {
  const raw = useSyncExternalStore(subscribe, read);
  return useMemo(() => parseHash(raw), [raw]);
}
