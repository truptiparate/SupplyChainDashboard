/* Chain Town: where the student is inside a level. A pure reducer, no React and no scene.
   start → watch → guess → see → (guess again, if the first guess was another one) → fix → fixing
   → (find, only where a level has one) → name.
   `ready` says the thing being watched has happened, so "Next" may appear: students set the pace,
   nothing moves on by itself. `built` counts the buildings of a fix that has to be done in order. */
export const STEPS = ["Watch", "Guess", "See", "Fix", "Name it"];
const STEP_OF = { start: -1, watch: 0, guess: 1, see: 2, again: 2, fix: 3, fixing: 3, find: 3, found: 3, name: 4 };
export const stepIndex = (s) => STEP_OF[s.phase];

export const begin = () => ({ phase: "start", beat: 0, first: null, pick: null, ready: true, tried: [], built: 0 });
const watchBeat = (s, lesson, beat) => ({ ...s, phase: "watch", beat, ready: !lesson.watch[beat].event });

export function advance(s, a, lesson) {
  switch (a.type) {
    case "restart": return watchBeat(begin(), lesson, 0);
    case "ready": return s.ready ? s : { ...s, ready: true };
    case "next":
      if (s.phase === "start") return watchBeat(s, lesson, 0);
      if (!s.ready) return s;
      if (s.phase === "watch") return s.beat + 1 < lesson.watch.length ? watchBeat(s, lesson, s.beat + 1) : { ...s, phase: "guess", beat: 0 };
      if (s.phase === "see") {
        if (s.beat + 1 < lesson.see.beats.length) return { ...s, beat: s.beat + 1 };
        return s.first === lesson.ask.answer ? { ...s, phase: "fix", beat: 0, pick: null } : { ...s, phase: "again", beat: 0, pick: null };
      }
      if (s.phase === "fixing") return lesson.find ? { ...s, phase: "find", pick: null, tried: [] } : { ...s, phase: "name" };
      if (s.phase === "found") return { ...s, phase: "name" };
      return s;
    case "answer":
      if (s.phase === "guess") return { ...s, phase: "see", beat: 0, first: a.id, pick: a.id, ready: false };
      if (s.phase === "again") return a.id === lesson.ask.answer ? { ...s, phase: "fix", pick: null } : { ...s, pick: a.id };
      return s;
    case "fix": {
      if (s.phase === "find") return a.id === lesson.find.answer ? { ...s, phase: "found", pick: a.id } : { ...s, pick: a.id, tried: [...s.tried, a.id] };
      const order = lesson.fixes;
      if (s.phase !== "fix" || s.tried.includes(a.id) || order.indexOf(a.id) >= 0 && order.indexOf(a.id) < s.built) return s;
      if (a.id === order[s.built]) return s.built + 1 === order.length ? { ...s, phase: "fixing", built: s.built + 1, pick: a.id, ready: false } : { ...s, built: s.built + 1, pick: a.id };
      // too early is not used up: this one is still needed later
      return order.includes(a.id) ? { ...s, pick: a.id } : { ...s, pick: a.id, tried: [...s.tried, a.id] };
    }
    default: return s;
  }
}
