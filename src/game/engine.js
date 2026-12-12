/* Chain Reaction: the rules, as a pure reducer. No React, no DOM; the state is plain JSON so the
   game can be saved in sessionStorage and resumed. Random numbers come from a seed kept in the state.

   Goal: be the first to hold all 4 links of a supply chain (Source, Make, Move, Sell).
   - Case space   → answer the case's dilemma (which move scored best?), or ~30% of the time
                    "guess the number" from its Impact tiles. Right = you win that
                    stage's link (or a shield, if you already have it). Wrong = the next player
                    may steal it from the options left.
   - Shock space  → a real disruption breaks that stage's link for EVERY player. A shield absorbs
                    it; otherwise each hit player gets one "Save it!" question to keep the link.
   - Boost space  → a real improvement gives you its stage's link (or a shield on it).
   - HQ           → shields one of your links.
   After MAX_ROUNDS, the most links wins (ties: most right answers). */
import { makeQuestion, makeNumberQuestion, makeEvent } from "./deck.js";

export const MAX_ROUNDS = 12;
/* Share of case spaces that ask "guess the number" (when the stage has number cases).
   Rescues are always dilemmas. */
export const NUMBER_SHARE = 0.3;
/* Save format. Bump it when the state shape changes: older saved games are then ignored. */
export const SAVE_VERSION = 2;
export const MASCOTS = ["ship", "truck", "plane", "factory"];

/* 20 spaces around a 6×6 ring, clockwise from the top-left corner (HQ).
   Each stage comes round every ~5 spaces; shocks never sit next to each other. */
const C = (stage) => ({ kind: "case", stage });
export const BOARD = [
  { kind: "hq" }, C(0), C(1), { kind: "boost" }, C(2), { kind: "shock" },
  C(3), C(0), { kind: "boost" }, C(1), { kind: "shock" },
  C(2), C(3), { kind: "boost" }, C(0), { kind: "shock" },
  C(1), C(2), C(3), { kind: "shock" },
];

/* Row/column of each space on the 6×6 grid (1-based, for CSS grid). */
export function spaceCell(i) {
  if (i <= 5) return [1, i + 1];
  if (i <= 10) return [i - 4, 6];
  if (i <= 15) return [6, 6 - (i - 10)];
  return [6 - (i - 15), 1];
}

/* mulberry32 on the seed stored in the state */
function rnd(st) {
  st.seed = (st.seed + 0x6d2b79f5) | 0;
  let t = st.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* Draw an id from a list, without repeats until the list is used up. */
function draw(st, key, list) {
  if (!list.length) return null;
  let left = list.filter((id) => !st.used[key].includes(id));
  if (!left.length) {
    st.used[key] = st.used[key].filter((id) => !list.includes(id));
    left = list;
  }
  const id = left[Math.floor(rnd(st) * left.length)];
  st.used[key].push(id);
  return id;
}

export function newGame(players, deck, seed = (Date.now() ^ (Math.random() * 1e9)) | 0) {
  return {
    v: SAVE_VERSION,
    id: seed, // fixed per game (seed itself advances with every random draw)
    seed,
    players: players.map((p, i) => ({
      name: p.name || `Team ${i + 1}`,
      mascot: p.mascot || MASCOTS[i % MASCOTS.length],
      pos: 0,
      links: [false, false, false, false],
      shields: [false, false, false, false],
      right: 0,
    })),
    turn: 0,
    round: 1,
    phase: "roll",
    die: null,
    move: null,
    card: null,
    note: "",
    pools: { byStage: deck.byStage, numByStage: deck.numByStage || deck.byStage.map(() => []), shocks: deck.shocks, boosts: deck.boosts },
    used: { q: [], num: [], shock: [], boost: [] },
    log: [],
    winners: null,
    endReason: null,
  };
}

const linkCount = (p) => p.links.filter(Boolean).length;
export const STAGE_NAMES = ["Source", "Make", "Move", "Sell"];

/* Give player `who` the link for `stage`, or a shield if they already hold it. */
function award(st, who, stage) {
  const p = st.players[who];
  if (!p.links[stage]) { p.links[stage] = true; return "link"; }
  if (!p.shields[stage]) { p.shields[stage] = true; return "shield"; }
  return null;
}

function checkChain(st) {
  const done = st.players.map((p, i) => (p.links.every(Boolean) ? i : -1)).filter((i) => i >= 0);
  if (done.length && !st.winners) { st.winners = done; st.endReason = "chain"; }
}

/* A case shown as a shock or boost card shouldn't come straight back as a dilemma. */
function seenStory(st, caseId) {
  if (caseId && !st.used.q.includes(caseId)) st.used.q.push(caseId);
}

/* The question on a case space: usually the case's dilemma, sometimes "guess the number".
   `numbers` is false for rescues, which are always dilemmas. */
function questionFor(st, stage, numbers = true) {
  const nums = st.pools.numByStage[stage];
  if (numbers && nums.length && rnd(st) < NUMBER_SHARE) {
    const q = makeNumberQuestion(draw(st, "num", nums), () => rnd(st));
    if (q) return q;
  }
  const pool = st.pools.byStage[stage].length ? st.pools.byStage[stage] : st.pools.byStage.flat();
  const id = draw(st, "q", pool);
  return id ? makeQuestion(id, () => rnd(st)) : null;
}

function land(st) {
  const who = st.turn, p = st.players[who], space = BOARD[p.pos];
  if (space.kind === "hq") {
    const s = p.links.findIndex((l, i) => l && !p.shields[i]);
    if (s >= 0) p.shields[s] = true;
    st.note = s >= 0 ? `${p.name} is back at HQ: their ${STAGE_NAMES[s]} link gets a shield.` : `${p.name} is back at HQ. Nothing to shield yet.`;
    return endTurn(st);
  }
  if (space.kind === "case") {
    const q = questionFor(st, space.stage);
    if (!q) { st.note = "No dilemma for this stage."; return endTurn(st); }
    st.card = { kind: "question", stage: space.stage, q, owner: who, answering: who, tried: [], steal: false, result: null };
    st.phase = "question";
    return;
  }
  if (space.kind === "boost") {
    const id = draw(st, "boost", st.pools.boosts);
    const ev = id ? makeEvent(id, "boost") : { kind: "boost", caseId: null, title: "Back-up plan", stage: Math.floor(rnd(st) * 4), headline: null, text: "Your team rehearses a plan B." };
    const got = award(st, who, ev.stage);
    seenStory(st, ev.caseId);
    st.log.push({ caseId: ev.caseId, kind: "boost", who, ok: got != null });
    st.card = { kind: "boost", ev, outcomes: [{ who, what: got || "full" }] };
    checkChain(st);
    st.phase = "event";
    return;
  }
  // shock: hits the same stage for everyone
  const id = draw(st, "shock", st.pools.shocks);
  const ev = id ? makeEvent(id, "shock") : { kind: "shock", caseId: null, title: "Sudden storm", stage: Math.floor(rnd(st) * 4), headline: null, text: "A storm shuts the route for a week.", hasQuestion: false };
  const outcomes = [], rescues = [];
  st.players.forEach((pl, i) => {
    if (!pl.links[ev.stage]) outcomes.push({ who: i, what: "safe" });
    else if (pl.shields[ev.stage]) { pl.shields[ev.stage] = false; outcomes.push({ who: i, what: "shielded" }); }
    else { outcomes.push({ who: i, what: "hit" }); rescues.push(i); }
  });
  seenStory(st, ev.caseId);
  st.log.push({ caseId: ev.caseId, kind: "shock", who, ok: rescues.length === 0 });
  st.card = { kind: "shock", ev, outcomes, rescues, rescue: null };
  st.phase = "event";
}

function endTurn(st) {
  st.card = null;
  if (st.winners) { st.phase = "over"; return; }
  st.turn = (st.turn + 1) % st.players.length;
  if (st.turn === 0) st.round++;
  if (st.round > MAX_ROUNDS) {
    const score = (p) => linkCount(p) * 100 + p.right;
    const top = Math.max(...st.players.map(score));
    st.winners = st.players.map((p, i) => (score(p) === top ? i : -1)).filter((i) => i >= 0);
    st.endReason = "time";
    st.round = MAX_ROUNDS;
    st.phase = "over";
    return;
  }
  st.phase = "roll";
}

export function reduce(state, action) {
  const st = structuredClone(state);
  const card = st.card;
  switch (action.type) {
    case "roll": {
      if (st.phase !== "roll") return state;
      const p = st.players[st.turn];
      const die = 1 + Math.floor(rnd(st) * 6);
      const from = p.pos;
      p.pos = (from + die) % BOARD.length;
      st.die = die;
      st.move = { who: st.turn, from, to: p.pos, die, n: (st.move?.n || 0) + 1 };
      st.note = "";
      land(st);
      return st;
    }
    case "answer": {
      const i = action.pick;
      if (st.phase === "question" && card?.kind === "question" && !card.result && !card.tried.includes(i) && card.q.options[i]) {
        const q = card.q;
        if (i === q.best) {
          const p = st.players[card.answering];
          p.right++;
          const got = award(st, card.answering, card.stage);
          card.result = { ok: true, who: card.answering, got };
          st.log.push({ caseId: q.caseId, kind: card.steal ? "steal" : "question", type: q.type, who: card.answering, ok: true });
          checkChain(st);
          st.phase = "reveal";
        } else {
          card.tried.push(i);
          const left = q.options.length - card.tried.length;
          if (!card.steal && st.players.length > 1 && left >= 2) {
            st.log.push({ caseId: q.caseId, kind: "question", type: q.type, who: card.answering, ok: false });
            card.steal = true;
            card.answering = (card.owner + 1) % st.players.length;
          } else {
            st.log.push({ caseId: q.caseId, kind: card.steal ? "steal" : "question", type: q.type, who: card.answering, ok: false });
            card.result = { ok: false, who: card.answering, got: null };
            st.phase = "reveal";
          }
        }
        return st;
      }
      if (st.phase === "rescue" && card?.rescue && card.rescue.ok == null && card.rescue.q.options[i]) {
        const r = card.rescue, p = st.players[r.who];
        r.pick = i;
        r.ok = i === r.q.best;
        if (r.ok) p.right++;
        else p.links[card.ev.stage] = false;
        st.log.push({ caseId: r.q.caseId, kind: "rescue", who: r.who, ok: r.ok });
        const o = card.outcomes.find((x) => x.who === r.who);
        if (o) o.what = r.ok ? "saved" : "lost";
        return st;
      }
      return state;
    }
    case "next": {
      if (st.phase === "reveal") { endTurn(st); return st; }
      if (st.phase === "event" || st.phase === "rescue") {
        if (st.phase === "rescue" && card.rescue.ok == null) return state; // answer first
        if (card.kind === "shock" && card.rescues.length) {
          const who = card.rescues.shift();
          // the first rescuer answers the shock case's own dilemma (when it has one); everyone after
          // gets a fresh question for that stage, since the first answer was revealed on screen
          const own = card.ev.hasQuestion && !card.ownUsed;
          const q = own ? makeQuestion(card.ev.caseId, () => rnd(st)) : questionFor(st, card.ev.stage, false);
          if (own) card.ownUsed = true;
          if (!q) { st.players[who].links[card.ev.stage] = false; card.outcomes.find((x) => x.who === who).what = "lost"; return st; }
          card.rescue = { who, q, own, pick: null, ok: null };
          st.phase = "rescue";
          return st;
        }
        endTurn(st);
        return st;
      }
      return state;
    }
    default:
      return state;
  }
}

/* Final standings, best first. */
export function standings(st) {
  return st.players
    .map((p, i) => ({ ...p, i, links: linkCount(p) }))
    .sort((a, b) => b.links - a.links || b.right - a.right);
}
