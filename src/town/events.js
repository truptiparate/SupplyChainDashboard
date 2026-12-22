/* Chain Town: what the `event` words in lessons.js do to the simulation, and which check in
   HAPPENED (sim.js) says that it has happened. The 3D scene, the flat drawing and the checks all
   use this list, so they can never disagree. "soon" means: only the first sign of it. */
import { build, trouble, CAP } from "./sim.js";

export const EVENTS = {
  source: (s) => build(s, "source"),
  road: (s) => trouble(s, "road"), storm: (s) => trouble(s, "road"),
  fire: (s) => trouble(s, "halt"), late: (s) => trouble(s, "late"), canal: (s) => trouble(s, "canal"),
  order: (s) => trouble(s, "bull", "soon"), bull: (s) => trouble(s, "bull"),
  sick: (s) => trouble(s, "bad", "soon"), ill: (s) => trouble(s, "bad"),
  // games about one case
  closed: (s) => { trouble(s, "halt"); s.source = CAP.source; }, // the goods are there, but may not leave
  swap: (s) => { build(s, "source2"); trouble(s, "halt"); },
  hot: (s) => trouble(s, "hot", "soon"), snap: (s) => trouble(s, "canal"), fog: (s) => trouble(s, "fog"),
  blind: (s) => trouble(s, "blind"),
  screens: (s) => trouble(s, "dark", "soon"), dark: (s) => trouble(s, "dark"),
};
export const WAITS = { road: "roadBlocked", storm: "roadBlocked", late: "late", canal: "stuck", hot: "hotTrain" };
