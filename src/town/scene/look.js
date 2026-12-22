/* Chain Town: from a game (src/town/games) to everything the scene needs to draw it. The burger town
   is simply the game without any wishes. */
import { LAYOUTS } from "./layout.js";
import { WORLDS } from "./worlds.js";
import { GOODS } from "./goods.js";

const NAMES = {
  source: "Farm", source2: "Second source", maker: "Factory", idle: "Nothing to pack", depot: "Depot", depot2: "Second depot", harbour: "Harbour",
  shop: "Shop", empty: "Empty", halt: "Farm on fire", bad: "Feels ill", stuck: "Stuck", caught: "Hot wheel found", fog: "Nobody looks here",
};
export const BURGER = { way: "burger", goods: { raw: "lettuce", box: "burger", part: "cheese" } };

export function lookOf(game = BURGER) {
  const g = game.goods;
  return {
    map: LAYOUTS[game.map || "town"], world: WORLDS[game.world || "burger"], names: { ...NAMES, ...game.names }, calm: !!game.calm, green: game.way === "burger",
    goods: { raw: GOODS[g.raw], box: GOODS[g.box], part: GOODS[g.part || g.raw] },
  };
}
