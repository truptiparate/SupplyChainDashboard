/* Chain Town: how a world looks. A world is a set of colours, plants and buildings; the roads come
   from a map (layout.js), the things that travel from goods.js. A new world is one more entry here.
     land     ground colours (all from kit.js if left out)
     water    [far, near]; sky: four colours for the page behind the island, middle to edge
     trees    [model, model, share of the first]; field: what grows on the plot front left
     source, source2, maker, depot, shop   functions that build a Kit
     trucks   [dark, main] per road; mill, hens: extras of the burger town */
import * as M from "./models.js";
import * as B from "./buildings.js";
import { C } from "./kit.js";

const LAND = { grass: C.grass, grass2: C.grass2, grass3: C.grass3, sand: C.sand, soil: C.soil };
const TRUCKS = { source: [C.leafDark, C.leaf], maker: [C.tealDark, C.teal], shop: [C.redDark, C.red], part: [C.orange, C.yellow] };
const BLUE_SKY = ["#8FD8E2", "#BFE9EC", "#E6F5EE", "#FFF3DA"];

export const WORLDS = {
  burger: {
    land: LAND, water: ["#5CC3D6", "#A4E8E2"], sky: BLUE_SKY,
    trees: [M.treeRound, M.treePine, 0.62], field: { a: C.lettuce, b: C.leaf, size: 1 }, mill: true, hens: true,
    source: M.farm, maker: M.factory, depot: M.depot, shop: M.shop, trucks: TRUCKS,
  },
  tropical: {
    land: { grass: "#9CCB52", grass2: "#86BA45", grass3: "#B7DB6E", sand: "#F9DFA4", soil: "#B06B42" }, water: ["#2FB9C6", "#8FEBD8"], sky: ["#7FDDDC", "#B9EFE2", "#FFF1CC", "#FFDDAE"],
    trees: [B.palm, () => M.treeRound("#4F9A41", "#6BB24B"), 0.45], field: { a: "#3E7A35", b: "#56973F", size: 1.55 },
    source: B.hacienda, maker: () => M.factory({ main: "#E0913A", dark: "#A9601D", top: "#5C9A3E" }), depot: () => M.depot({ main: "#7A9E4A", dark: "#557433", awning: "#F6C65B" }), shop: () => M.shop({ roof: "#5C9A3E", base: "#E0B04A" }),
    trucks: { source: ["#A9601D", "#E0913A"], maker: ["#557433", "#7FAE4B"], shop: ["#3B7A74", "#4FA79E"], part: TRUCKS.part },
  },
  tech: {
    land: { grass: "#A9D69A", grass2: "#97C98B", grass3: "#BFE3B2", sand: "#E9E6DC", soil: "#9FB3A0" }, water: ["#6FA8E0", "#BADCF5"], sky: ["#A9CBF0", "#CFE1F7", "#EEF0FA", "#FBEFF5"],
    trees: [() => M.treeRound("#5BB08B", "#7CC7A1"), () => M.treePine("#3C8C74", "#54A588", "#72BB9D"), 0.75], field: null,
    source: B.cellPlant, source2: () => B.cellPlant({ main: "#D98236", dark: "#A85C1B" }), maker: B.techHall, depot: () => M.depot({ main: "#5E6E8C", dark: "#414F6B", awning: "#8FD5F2" }), shop: () => M.shop({ roof: "#4C6FD1", base: "#C9D4EE" }),
    trucks: { source: ["#33509F", "#4C6FD1"], maker: ["#22324A", "#5E6E8C"], shop: ["#2D7C93", "#45A9C4"], part: TRUCKS.part }, trucks2: ["#A85C1B", "#D98236"],
  },
  savanna: {
    land: { grass: "#D5C473", grass2: "#C8B463", grass3: "#E2D48C", sand: "#F3DDB0", soil: "#BF8A5A" }, water: ["#58B4C4", "#B5E3D9"], sky: ["#A6D8D8", "#DCEBDD", "#FBEBCB", "#F8D6A8"],
    trees: [B.acacia, B.rock, 0.72], field: null,
    source: B.smelter, maker: () => B.techHall({ main: "#4FAE62", dark: "#2B3A4A" }), depot: () => M.depot({ main: "#7D8C6A", dark: "#5C6A4C", awning: "#E8C15A" }), shop: () => M.shop({ roof: "#3D9455", base: "#D9C9A5" }),
    trucks: { source: ["#5F4A40", "#96705A"], maker: ["#2F7A41", "#4FAE62"], shop: ["#2C5E86", "#4B8CBF"], part: TRUCKS.part },
  },
  valley: {
    land: { grass: "#9CC97B", grass2: "#8ABB6A", grass3: "#B2D893", sand: "#E3DDC8", soil: "#A98F6C" }, water: ["#79B7CF", "#BFE3E6"], sky: ["#BBD9E6", "#D9E8EC", "#F0F1E8", "#F7E9D2"],
    trees: [M.treePine, () => M.treeRound("#6FAE58", "#8DC46F"), 0.7], field: null,
    source: B.silos, maker: B.chemPlant, depot: () => M.depot({ main: "#5B86A8", dark: "#3E647F", awning: "#EE9A3C" }), shop: () => M.shop({ roof: "#D77F22", base: "#C5D3DA" }),
    trucks: { source: ["#A85C1B", "#D9822B"], maker: ["#1D6F78", "#2FA0A8"], shop: ["#3E647F", "#5B86A8"], part: ["#2C639E", "#3E7FC0"] },
  },
};
