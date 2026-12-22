/* Chain Town: which levels were finished and whether sound is on. Kept in this browser only, like
   the opened islands in src/data/progress.js. */
const KEY = "fib-town-v1";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode etc. */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* same */ } };

export const levelDone = (id) => !!saved.done?.[id];
export function markLevelDone(id) { if (!levelDone(id)) { saved = { ...saved, done: { ...saved.done, [id]: true } }; save(); } }
export const soundOn = () => !!saved.sound;
export function setSoundOn(on) { saved = { ...saved, sound: on }; save(); }
