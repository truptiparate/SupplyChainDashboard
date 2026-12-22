import { createContext, useContext } from "react";
import { lookOf } from "./scene/look.js";

/* Chain Town: the little pictures on the answer buttons. Same colours as the 3D town: a game about
   one case brings its own (coloursOf), the levels use the burger colours. */
const BURGER = { lid: "#E8553F", base: "#FFF6E4", raw: "#7FD04F", raw2: "#5FB458", crate: "#B8804E", main: "#E8553F", make: "#2FA899", grass: "#A5D26F" };
export function coloursOf(game) {
  if (!game) return BURGER;
  const { goods, world } = lookOf(game);
  return { lid: goods.box.lid, base: goods.box.base, raw: goods.raw.lid, raw2: goods.raw.lid, crate: goods.raw.base, main: world.trucks.shop[1], make: world.trucks.maker[1], grass: world.land.grass };
}
export const Colours = createContext(BURGER);
const useC = () => useContext(Colours);
const INK = "#0E2A3B";
const line = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" };
function Pic({ ground, children }) {
  const c = useC();
  return <svg viewBox="0 0 120 84" aria-hidden="true"><ellipse cx="60" cy="78" rx="54" ry="5" fill={ground || c.grass} />{children}</svg>;
}
const Box = ({ x, y, sticker, c = useC() }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width="13" height="6" y="6" rx="2" fill={c.base} stroke={INK} strokeWidth="1.4" />
    <rect width="14" height="6.5" x="-.5" rx="2.4" fill={c.lid} stroke={INK} strokeWidth="1.4" />
    {sticker && <circle cx="6.5" cy="6.5" r="3.2" fill={sticker} stroke={INK} strokeWidth="1.2" />}
  </g>
);
const Crate = ({ x, y, c = useC() }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle cx="4" cy="3" r="3" fill={c.raw} stroke={INK} strokeWidth="1.2" /><circle cx="9.5" cy="3" r="3" fill={c.raw2} stroke={INK} strokeWidth="1.2" />
    <rect y="4" width="13.5" height="8" rx="1.6" fill={c.crate} stroke={INK} strokeWidth="1.4" />
  </g>
);
const Face = ({ x, y, mood }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="13" fill={mood === "sad" ? "#FFC83D" : mood === "wow" ? "#7FD04F" : "#BFE6F2"} {...line} />
    <circle cx="-4.5" cy="-2.5" r="1.6" fill={INK} /><circle cx="4.5" cy="-2.5" r="1.6" fill={INK} />
    <path d={mood === "sad" ? "M-5 6q5-5 10 0" : mood === "wow" ? "M-6 2q6 9 12 0z" : "M-5 4h10"} fill={mood === "wow" ? INK : "none"} {...line} />
  </g>
);
const TOP = [22, 37, 52, 67].map((x) => [x, 40]), LOW = [22, 37, 52, 67].map((x) => [x, 57]);
/* A shop with boxes on its shelves. */
const Shop = ({ boxes = [], mood, c = useC() }) => (
  <>
    <rect x="14" y="26" width="92" height="50" rx="5" fill="#FFF6E4" {...line} />
    {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${10 + i * 14.3} 14h14.3v14a7.1 7.1 0 0 1-14.3 0z`} fill={i % 2 ? "#fff" : c.main} stroke={INK} strokeWidth="1.6" />)}
    <path d="M20 54h64M20 71h64" stroke="#B8804E" strokeWidth="3" strokeLinecap="round" />
    {boxes.map(([x, y]) => <Box key={`${x}${y}`} x={x} y={y} />)}
    {mood && <Face x={96} y={58} mood={mood} />}
  </>
);
const Factory = ({ smoke, children, c = useC() }) => (
  <>
    {smoke && [[20, 13, 5], [28, 7, 7], [39, 5, 6]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" stroke={INK} strokeWidth="1.6" />)}
    <path d="M14 76V24h10v18l20-12v12l20-12v12l20-12v12l20-12v46z" fill="#FFF6E4" {...line} />
    <path d="M14 34h10v8L14 48z" fill="#E8553F" {...line} />
    <path d="M14 64h90v12H14z" fill={c.make} {...line} />
    {children}
  </>
);
const Farm = () => (
  <>
    <path d="M28 76V42l26-20 26 20v34z" fill="#E8553F" {...line} /><path d="M22 45 54 18l32 27" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M43 76V52h22v24zM43 52l22 24M65 52 43 76" fill="#FFF6E4" {...line} />
    <rect x="86" y="36" width="16" height="40" fill="#FFF6E4" {...line} /><path d="M86 36a8 9 0 0 1 16 0z" fill="#E8553F" {...line} />
    <Crate x={8} y={64} />
  </>
);
const Truck = ({ x = 0, y = 0, load = true, lines, sleepy, c = useC() }) => (
  <g transform={`translate(${x} ${y})`}>
    {load && [[20, 32], [34, 32], [48, 32], [27, 20], [41, 20]].map(([a, b]) => <Box key={`${a}${b}`} x={a} y={b} />)}
    <rect x="14" y="45" width="54" height="13" rx="3" fill={c.main} {...line} />
    <path d="M70 58V34h14l10 12v12z" fill={c.main} {...line} /><path d="M75 38h8l6 8H75z" fill="#BFE6F2" {...line} />
    {[28, 80].map((w) => <g key={w}><circle cx={w} cy="60" r="8" fill="#2B3A4A" {...line} /><circle cx={w} cy="60" r="3" fill="#D9DDE0" /></g>)}
    {lines && <path d="M2 38h9M-3 47h12M2 56h9" {...line} strokeWidth="2.6" fill="none" />}
    {sleepy && <text x="86" y="26" fontSize="17" fontWeight="800" fill={INK} fontFamily="inherit">z<tspan dx="1" dy="-7" fontSize="13">z</tspan></text>}
  </g>
);
const Ship = ({ x = 0, y = 0, s = 1, color = "#2C639E" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="8" y="2" width="11" height="12" rx="2" fill="#fff" {...line} />
    <circle cx="28" cy="9" r="5" fill="#FFC83D" stroke={INK} strokeWidth="1.6" /><circle cx="39" cy="9" r="5" fill="#FFC83D" stroke={INK} strokeWidth="1.6" />
    <path d="M2 14h52l-7 12H8z" fill={color} {...line} />
  </g>
);
const Sea = ({ children }) => (
  <svg viewBox="0 0 120 84" aria-hidden="true">
    <rect width="120" height="84" rx="10" fill="#8FDCE6" />
    <path d="M10 76q5-4 10 0t10 0M50 78q5-4 10 0t10 0M86 75q5-4 10 0t10 0" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    {children}
  </svg>
);
const Bank = () => <><path d="M34 0h56v18q-28 9-56 0zM34 84V66q28-9 56 0v18z" fill="#F6E3B0" {...line} /><g transform="rotate(48 62 42)"><Ship x={35} y={29} color="#BF3E2D" /></g></>;
const pile = (rows) => rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => [60 - n * 7.2 + i * 14.4, 64 - r * 12]));
const Three = ({ gone, keep }) => [[16, 48], [48, 48], [80, 48]].map(([x, y], i) => (
  <g key={x} opacity={gone.includes(i) ? 0.95 : 1}>
    <g transform={`translate(${x} ${y}) scale(1.75)`}><Box x={0} y={0} /></g>
    {gone.includes(i) ? <path d={`M${x - 3} ${y - 6}l30 34M${x + 27} ${y - 6}l-30 34`} stroke="#C7402B" strokeWidth="5" strokeLinecap="round" /> : keep && <path d={`M${x + 4} ${y - 14}l6 6 11-12`} stroke="#23806F" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
  </g>
));

/* For the games about one case. */
const Good = ({ hot, children }) => (
  <>
    <g transform="translate(37 26) scale(3.4)"><Box x={0} y={0} /></g>
    {hot && <><path d="M42 27q18-19 36 0z" fill="#E8452F" {...line} /><path d="M46 17q-5-6 0-11M60 14q-5-6 0-11M74 17q-5-6 0-11" stroke="#E8452F" strokeWidth="3.4" fill="none" strokeLinecap="round" /></>}
    {children}
  </>
);
const Tick = ({ x, y, s = 1 }) => <g transform={`translate(${x} ${y}) scale(${s})`}><circle r="11" fill="#23806F" {...line} /><path d="M-5 0l3.6 4L5-4" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>;
const Fast = ({ x, y }) => <path d={`M${x} ${y}h11M${x - 4} ${y + 10}h15M${x} ${y + 20}h11`} {...line} strokeWidth="2.8" fill="none" />;
const Hole = ({ x, y, children }) => ( // a small mine
  <g transform={`translate(${x} ${y})`}>
    <path d="M-17 22C-17-2 17-2 17 22z" fill="#B9956F" {...line} /><path d="M-7 22V9h14v13z" fill="#33261E" {...line} />
    {children}
  </g>
);
const Mines = ({ mark, fog }) => (
  <Pic>
    {[[24, 54], [60, 54], [96, 54]].map(([x, y]) => <Hole key={x} x={x} y={y}>{mark}</Hole>)}
    {fog && <g fill="#EDEAE2" stroke={INK} strokeWidth="1.8">{[[18, 62, 15], [44, 58, 17], [74, 58, 17], [102, 62, 15], [32, 70, 13], [60, 70, 15], [88, 70, 13]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}</g>}
    {fog && <text x="60" y="38" textAnchor="middle" fontSize="34" fontWeight="800" fill={INK} fontFamily="inherit">?</text>}
  </Pic>
);
const Wheel = ({ color = "#8D9BA6", split }) => {
  const half = <><circle cx="60" cy="42" r="25" fill={color} {...line} strokeWidth="2.6" /><circle cx="60" cy="42" r="17" fill="none" stroke={INK} strokeWidth="1.8" opacity=".5" /><circle cx="60" cy="42" r="6" fill="#fff" {...line} /></>;
  return (
    <>
      <path d="M8 71h104" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M18 77h8M42 77h8M66 77h8M90 77h8" stroke="#B8804E" strokeWidth="5" strokeLinecap="round" />
      {split ? <><g clipPath="inset(0)" transform="translate(-6 0) rotate(-9 60 66)">{half}</g><path d="M62 14 54 30l12 8-12 12 9 20" stroke="#fff" strokeWidth="7" fill="none" /><path d="M62 14 54 30l12 8-12 12 9 20" {...line} strokeWidth="2.6" fill="none" /></> : half}
    </>
  );
};

const ART = {
  goodsHot: () => <Pic ground="#D9E4E7"><Good hot /></Pic>,
  goodsGood: () => <Pic ground="#D9E4E7"><Good><Tick x={90} y={26} /></Good></Pic>,
  goodsFast: () => <Pic ground="#D9E4E7"><Good><Fast x={16} y={36} /><path d="M98 10 88 27h8l-4 14 13-19h-8z" fill="#FFC83D" {...line} /></Good></Pic>,
  gateShut: () => (
    <Pic>
      {[[14, 62], [31, 62], [48, 62], [22, 50], [39, 50]].map(([x, y]) => <Crate key={`${x}${y}`} x={x} y={y} />)}
      <path d="M96 76V34" {...line} strokeWidth="6" /><path d="M66 38h46" stroke="#fff" strokeWidth="11" strokeLinecap="round" /><path d="M66 38h46" stroke="#D9432F" strokeWidth="9" strokeDasharray="9 9" /><circle cx="96" cy="26" r="7" fill="#D9432F" {...line} />
    </Pic>
  ),
  knowNone: () => <Mines fog />,
  knowAll: () => <Mines mark={<path d="M0 0c-9-10-7-18 0-18s9 8 0 18z" fill="#FF8A1F" {...line} />} />,
  knowSafe: () => <Mines mark={<Tick x={0} y={-10} s={0.85} />} />,
  wheelBreak: () => <Pic><Wheel color="#E8452F" split /></Pic>,
  wheelCool: () => <Pic><Wheel color="#8EC9E6" /><path d="M98 12v20M89.500 17l17 10M106.500 17l-17 10" stroke="#2F7FE0" strokeWidth="3.400" strokeLinecap="round" /></Pic>,
  wheelFast: () => <Pic><Wheel color="#E8452F" /><Fast x={12} y={30} /></Pic>,
  shopSame: () => <Pic><Shop mood="ok" boxes={[...TOP.slice(0, 2), ...LOW.slice(0, 3)]} /></Pic>,
  shopEmpty: () => <Pic><Shop mood="sad" /></Pic>,
  shopFull: () => <Pic><Shop mood="wow" boxes={[...TOP, ...LOW]} /></Pic>,
  shopRoom: () => (
    <Pic>
      <g transform="translate(-6 8) scale(.8 .9)"><Shop boxes={[...TOP.slice(1), ...LOW]} /></g>
      <path d="M82 76V40h34v36z" fill="#2FA899" {...line} /><path d="M78 41l21-13 21 13z" fill="#1F7F76" {...line} />
      {[[86, 62], [101, 62], [86, 48], [101, 48]].map(([x, y]) => <Box key={`${x}${y}`} x={x} y={y} />)}
    </Pic>
  ),
  shopsAll: () => <Pic>{[0, 40, 80].map((x) => <g key={x} transform={`translate(${x - 2} 34) scale(.36 .54)`}><Shop boxes={[...TOP, ...LOW]} /></g>)}</Pic>,
  farm: () => <Pic><Farm /></Pic>,
  factory: () => <Pic><Factory smoke><Box x={44} y={50} /><Box x={62} y={50} /></Factory></Pic>,
  factoryStop: () => <Pic><Factory /><Face x={92} y={24} mood="sad" /></Pic>,
  factoryFast: () => <Pic><Factory smoke>{[32, 48, 64, 80].map((x) => <Box key={x} x={x} y={50} />)}</Factory><path d="M106 26h10M108 36h10M106 46h10" {...line} strokeWidth="2.6" /></Pic>,
  pileNone: () => <Pic><Crate x={53} y={64} /></Pic>,
  pileSmall: () => <Pic>{pile([3, 2]).map(([x, y]) => <Crate key={`${x}${y}`} x={x} y={y} />)}</Pic>,
  pileHuge: () => <Pic>{pile([7, 6, 5, 4, 2]).map(([x, y]) => <Crate key={`${x}${y}`} x={x} y={y} />)}</Pic>,
  shipPass: () => <Sea><Bank /><Ship x={76} y={28} s={0.62} /><path d="M58 40q-22-16-44-3l7-9M14 37l11 2" {...line} strokeWidth="3" fill="none" /></Sea>,
  shipWait: () => <Sea><g transform="translate(-28 0)"><Bank /></g>{[0, 1, 2].map((i) => <Ship key={i} x={62 + i * 6} y={6 + i * 25} s={0.8} />)}</Sea>,
  shipJump: () => <Sea><Bank /><g transform="rotate(-14 60 14)"><Ship x={42} y={0} s={0.68} /></g><path d="M100 46Q62-24 18 40l-1-11M18 40l10-5" {...line} strokeWidth="3" fill="none" strokeDasharray="1 6" /></Sea>,
  boxOne: () => <Pic ground="#D9E4E7"><Three gone={[1]} keep /></Pic>,
  boxAll: () => <Pic ground="#D9E4E7"><Three gone={[0, 1, 2]} /></Pic>,
  boxNone: () => <Pic ground="#D9E4E7"><Three gone={[]} keep /></Pic>,
  truckGo: () => <Pic ground="#B9C4CC"><Truck x={12} y={9} lines /></Pic>,
  truckTwo: () => <Pic ground="#B9C4CC"><g transform="translate(24 0) scale(.72)"><Truck x={14} y={-6} lines /></g><g transform="translate(6 24) scale(.8)"><Truck x={8} y={0} lines /></g></Pic>,
  truckSleep: () => <Pic ground="#B9C4CC"><Truck x={8} y={9} load={false} sleepy /></Pic>,
};
export default function Art({ name }) {
  const A = ART[name];
  return A ? <A /> : null;
}
