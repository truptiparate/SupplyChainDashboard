/* Where each industry's island sits on the sea chart, generated from the data.
   Islands go on hexagonal rings around Harbour HQ: ring k has 6·k slots, the biggest
   industries take the inner rings, and a partly filled ring spreads its islands evenly.
   Nothing here knows any industry by name, so adding industries never needs new
   coordinates — the chart simply grows. Pure function: same input, same layout. */

export const ISL_R = 105;      // island radius (fixed, never grows with case count)
const STEP = 320;             // centre-to-centre distance between neighbouring slots
const SX = 1.25, SY = 0.92;   // stretch the hex wider than tall to suit wide screens
const PAD = { x: 200, top: 200, bottom: 170 }; // room for blobs, flags and pins

function rng(seed) {
  let s = 0;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// The 6·k cells of hex ring k, in order around the ring (axial coords → x/y units).
function ringCells(k) {
  const dirs = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const cells = [];
  let q = -k, r = k; // start at "south-west" corner (direction 4 · k)
  for (let side = 0; side < 6; side++) {
    for (let i = 0; i < k; i++) {
      cells.push({ x: (q + r / 2) * STEP * SX, y: r * STEP * 0.866 * SY });
      q += dirs[side][0]; r += dirs[side][1];
    }
  }
  return cells;
}

/* names: industry names, biggest first. Returns { pos, hq, width, height, rings, links, feeders }.
   links: neighbours on the same ring (sea lanes); feeders: [island, inner island or null = HQ]. */
export function layoutIslands(names) {
  const pos = {}, rings = [];
  let k = 1, i = 0;
  while (i < names.length) {
    const cells = ringCells(k);
    const take = Math.min(cells.length, names.length - i);
    // a partly filled ring uses its widest slots first (screens are wide), alternating
    // sides so it stays balanced, then goes round in angle order for the sea lanes
    const chosen = cells.length === take ? cells
      : [...cells].sort((a, b) => Math.abs(a.y) - Math.abs(b.y) || Math.abs(b.x) - Math.abs(a.x) || a.x - b.x).slice(0, take);
    chosen.sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
    const ring = [];
    for (const cell of chosen) {
      const R = rng(names[i]);
      pos[names[i]] = { x: cell.x + (R() - 0.5) * 40, y: cell.y + (R() - 0.5) * 16 };
      ring.push(names[i]);
      i++;
    }
    rings.push(ring);
    k++;
  }

  // shift everything so the chart starts at 0,0
  const xs = [0, ...Object.values(pos).map((p) => p.x)], ys = [0, ...Object.values(pos).map((p) => p.y)];
  const minX = Math.min(...xs) - PAD.x, minY = Math.min(...ys) - PAD.top;
  const width = Math.max(...xs) + PAD.x - minX, height = Math.max(...ys) + PAD.bottom - minY;
  for (const n in pos) { pos[n].x -= minX; pos[n].y -= minY; }
  const hq = { x: -minX, y: -minY };

  const links = [];
  rings.forEach((ring) => {
    if (ring.length < 2) return;
    ring.forEach((n, j) => {
      const m = ring[(j + 1) % ring.length];
      if (ring.length > 2 || j === 0) links.push([n, m]);
    });
  });
  // each outer island is "fed" from the nearest island one ring further in (ring 1 from HQ)
  const feeders = [];
  rings.forEach((ring, ri) => ring.forEach((n) => {
    if (ri === 0) return feeders.push([n, null]);
    const inner = rings[ri - 1];
    let best = inner[0], bd = Infinity;
    for (const m of inner) {
      const d = Math.hypot(pos[m].x - pos[n].x, pos[m].y - pos[n].y);
      if (d < bd) { bd = d; best = m; }
    }
    feeders.push([n, best]);
  }));
  return { pos, hq, width: Math.round(width), height: Math.round(height), rings, links, feeders };
}
