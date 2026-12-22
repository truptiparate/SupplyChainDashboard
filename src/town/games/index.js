/* Chain Town: one game per case. A game is only words and wishes; the town, the steps and the ways to
   play are shared. To add one: write FIB-0xx.js (copy the one with the same `way`), add its line here
   and run node scripts/town-check.mjs. Only this small list is loaded with the site, a game when it
   is opened.

   Fields, besides those of a level (see lessons.js):
     way     how it is played and what the checker must prove:
             source  a second supplier          check   test boxes, then find the bad one
             behind  lift the fog and find      sensor  notice it early, before the danger spot
     map     town | valley | rail (scene/layout.js); world (scene/worlds.js); goods: raw, box and part
             (scene/goods.js); names: what the signs say (scene/look.js has the defaults)
     has     what stands from the start, only if it is more than source, maker, depot and shops
     calm    a serious case: nothing is acted out, no cheering, no confetti, no shaking */
const GAMES = {
  "FIB-012": () => import("./FIB-012.js"),
  "FIB-014": () => import("./FIB-014.js"),
  "FIB-021": () => import("./FIB-021.js"),
  "FIB-028": () => import("./FIB-028.js"),
};
export const GAME_IDS = Object.keys(GAMES);
export const hasGame = (id) => id in GAMES;
/* A game in the shape of a level, so the same steps can play it. */
export const loadGame = async (id) => {
  const g = (await GAMES[id]()).default;
  return { has: {}, ...g, fixes: g.fix.order || [g.fix.answer], real: { caseId: g.id, ...g.real } };
};
