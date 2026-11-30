/* "Did you know?" supply chain facts — shown at random on the sea chart, the
   Logbook, and each case page (see FactCard in App.jsx). HAND-AUTHORED, like
   impact.js: not extracted from the workbook. Keep each fact to one or two
   short sentences, and keep the source so it can be checked.

   Fact fields:
     text     the fact itself
     concept  optional key into CONCEPTS below — shown as a small
              "You're learning: ..." line. Leave out when no concept fits.
     cases    optional case ids that show the idea in action ("See it happen").
     source   where the fact comes from (not shown in the UI, kept for checking)

   To add a fact: add a row to FACTS. To add a concept: add a row to CONCEPTS. */

export const CONCEPTS = {
  bullwhip: { name: "The bullwhip effect", line: "Small changes in customer demand grow into big swings in orders further up the chain." },
  jit: { name: "Just-in-time", line: "Make and move only what's needed, when it's needed: little stock, but little buffer." },
  singlePoint: { name: "Single point of failure", line: "When one supplier, site or part fails, everything that depends on it stops." },
  multiSourcing: { name: "Multi-sourcing", line: "Buying from more than one supplier so a single failure doesn't stop you." },
  concentration: { name: "Supply concentration", line: "When too much comes from one place, a local problem becomes a global one." },
  visibility: { name: "Supply chain visibility", line: "Knowing where your stock, orders and suppliers are, in real time and several tiers deep." },
  leadTime: { name: "Lead time", line: "The time between deciding you need something and having it ready to use." },
  containers: { name: "Containerisation", line: "Standard boxes that move between ship, train and truck without being unpacked." },
  chokepoint: { name: "Chokepoints", line: "Narrow passages that a big share of world trade has to squeeze through." },
  vertical: { name: "Vertical integration", line: "Owning more of your own supply chain instead of buying from suppliers." },
  standardisation: { name: "Standardisation", line: "Using the same parts and processes everywhere to cut cost and complexity." },
  cyber: { name: "Cyber risk", line: "IT systems are part of the supply chain: when they go down, goods stop moving too." },
  collaboration: { name: "Supplier collaboration", line: "Partners sharing information and effort so the whole chain recovers faster." },
  recall: { name: "Quality & recalls", line: "Spotting faulty products early, tracing where they went and getting them back." },
  demand: { name: "Demand shaping", line: "Influencing what and when customers buy, not just reacting to it." },
  interdependence: { name: "Interdependence", line: "When sites feed each other directly, efficiency rises, and so does knock-on risk." },
  waste: { name: "Waste", line: "Product lost between source and customer: costly for business and for the planet." },
  vmi: { name: "Vendor-managed inventory", line: "The supplier watches the retailer's stock and refills it, instead of waiting for orders." },
  transportSafety: { name: "Transport safety", line: "Moving dangerous goods safely: routes, inspections, and what happens when it goes wrong." },
  lean: { name: "Lean & quality", line: "Fix problems where they start, so defects don't travel down the line." },
};

export const FACTS = [
  // --- Bullwhip effect ---
  { id: "pampers", concept: "bullwhip", cases: ["FIB-010"], source: "Lee, Padmanabhan & Whang, Sloan Management Review, 1997",
    text: "Babies use nappies at a steady rate, yet P&G found Pampers orders swung wildly the further up the chain they looked. That's how the bullwhip effect got famous." },
  { id: "beer-game", concept: "bullwhip", cases: ["FIB-010"], source: "MIT Sloan, system dynamics group (1960s)",
    text: "In MIT's \"Beer Game\", players pass orders for beer along a pretend supply chain. Customer demand barely changes, yet players almost always end up with huge pile-ups and shortages." },
  { id: "cisco-phantom", concept: "bullwhip", cases: ["FIB-010"], source: "Cisco FIB-010 case; Lee, Stanford GSB case study",
    text: "During the 2000 dot-com boom, Cisco's customers ordered the same parts from several sources at once. Cisco saw 'demand' that didn't really exist." },

  // --- Containers & oceans ---
  { id: "ideal-x", concept: "containers", cases: ["FIB-018"], source: "Marc Levinson, The Box (2006)",
    text: "The first container ship, the Ideal X (1956), carried just 58 boxes. Loading cost fell from about $5.86 a ton to 16 cents." },
  { id: "sea-80", concept: "chokepoint", cases: ["FIB-018"], source: "UNCTAD, Review of Maritime Transport",
    text: "Roughly 80% of world trade by volume travels by sea." },
  { id: "ever-given-size", concept: "chokepoint", cases: ["FIB-018"], source: "Suez Canal Authority; press coverage, March 2021",
    text: "The Ever Given is about 400 m long, roughly four football pitches, and in 2021 it got wedged sideways across the Suez Canal." },
  { id: "ever-given-moon", concept: "chokepoint", cases: ["FIB-018"], source: "Press coverage, March 2021",
    text: "Diggers and tugs worked for days to free the Ever Given, but a big spring tide under a full moon gave the final lift." },

  // --- Toyota / JIT / lean ---
  { id: "kanban", concept: "jit", cases: ["FIB-009", "FIB-006"], source: "Taiichi Ohno, Toyota Production System",
    text: "Toyota's famous kanban system was inspired by American supermarkets, which only restocked a shelf once customers had taken items off it." },
  { id: "car-parts", concept: "singlePoint", cases: ["FIB-009"], source: "Toyota",
    text: "A typical car is built from around 30,000 parts. If just one of them is missing, the car can't leave the line." },
  { id: "aisin-brother", concept: "collaboration", cases: ["FIB-009"], source: "Nishiguchi & Beaudet, Sloan Management Review, 1998",
    text: "After a 1997 fire wiped out Toyota's only brake-valve supplier, companies that had never made the part stepped in, including Brother, best known for sewing machines and printers." },
  { id: "andon", concept: "lean", source: "Toyota Production System",
    text: "On a Toyota line, any worker can pull the andon cord to stop production if they spot a problem. Stopping early is cheaper than shipping a defect." },
  { id: "rescue", concept: "visibility", cases: ["FIB-006"], source: "Toyota, post-2011 supplier mapping (RESCUE)",
    text: "After the 2011 earthquake, Toyota discovered it didn't know many of the suppliers behind its suppliers, so it built a database mapping them several tiers deep." },
  { id: "renesas", concept: "concentration", cases: ["FIB-006"], source: "Reuters / industry reporting, 2011",
    text: "In 2011, one Japanese chipmaker, Renesas, made roughly 40% of the world's car microcontrollers, so the quake that hit its plant hit carmakers worldwide." },

  // --- Single case studies ---
  { id: "nokia-ericsson", concept: "multiSourcing", cases: ["FIB-001"], source: "FIB-001 case; Wall Street Journal, 2001",
    text: "The same 10-minute fire hit Nokia and Ericsson. Nokia spotted the problem within days and grabbed other suppliers' capacity; Ericsson waited, and lost about $400M." },
  { id: "zara-twice", concept: "leadTime", cases: ["FIB-002"], source: "Inditex; widely reported (e.g. HBR case 'Zara: Fast Fashion')",
    text: "Zara stores get new deliveries about twice a week, so shoppers learn there's always something new, and that it might not be there next time." },
  { id: "barcode", concept: "visibility", cases: ["FIB-002"], source: "GS1; Smithsonian",
    text: "The first product ever scanned with a barcode was a pack of Wrigley's Juicy Fruit gum, in Troy, Ohio, on 26 June 1974." },
  { id: "tesla-seats", concept: "vertical", cases: ["FIB-003"], source: "Widely reported; Tesla seat plant, Fremont",
    text: "Most carmakers buy their seats from specialist suppliers. Tesla makes its own." },
  { id: "river-rouge", concept: "vertical", cases: ["FIB-003"], source: "The Henry Ford museum",
    text: "Ford's River Rouge plant in the 1920s took in iron ore and rubber at one end and drove finished cars out of the other." },
  { id: "ryanair-737", concept: "standardisation", cases: ["FIB-004"], source: "Ryanair fleet information",
    text: "Ryanair's own fleet is made up entirely of Boeing 737s. One aircraft type means shared spare parts, shared training, and any pilot can fly any plane." },
  { id: "notpetya-ghana", concept: "cyber", cases: ["FIB-005"], source: "Wired, 'The Untold Story of NotPetya', 2018",
    text: "When NotPetya wiped Maersk's IT in 2017, one key server survived only because a power cut in Ghana had knocked it offline. It was flown to London to rebuild the network." },
  { id: "kfc-fck", concept: "singlePoint", cases: ["FIB-007"], source: "KFC UK, February 2018",
    text: "When KFC UK ran out of chicken in 2018 after switching to a single delivery depot, it apologised with a newspaper ad showing an empty bucket labelled 'FCK'." },
  { id: "firestone-heat", concept: "recall", cases: ["FIB-008"], source: "NHTSA investigation, 2000",
    text: "The Firestone tyres that failed most often were on cars in hot states like Texas, Arizona and Florida. Heat turned a weak design into a deadly one." },
  { id: "hens-lead", concept: "leadTime", cases: ["FIB-011"], source: "USDA / poultry industry guidance",
    text: "You can't restock eggs quickly after bird flu: a new hen needs about five months to grow up before she lays her first egg." },
  { id: "avocado-michoacan", concept: "concentration", cases: ["FIB-012"], source: "USDA APHIS",
    text: "For decades, Michoacán was the only Mexican state allowed to export avocados to the US. One region fed a whole country's guacamole." },
  { id: "avocado-tree", concept: "leadTime", cases: ["FIB-012"], source: "University of California Agriculture",
    text: "Avocados only ripen after they're picked, so growers can leave them hanging on the tree for months, like a living warehouse." },
  { id: "diamond-forever", concept: "demand", cases: ["FIB-013"], source: "N.W. Ayer for De Beers, 1947",
    text: "\"A Diamond is Forever\" was an advertising slogan written for De Beers in 1947. It helped turn engagement rings into a must-have." },
  { id: "note7-two-suppliers", concept: "multiSourcing", cases: ["FIB-014"], source: "Samsung investigation results, January 2017",
    text: "The Galaxy Note 7 had two battery suppliers, and both sets of batteries caught fire. Two suppliers don't help if they share the same flaw." },
  { id: "basf-verbund", concept: "interdependence", cases: ["FIB-015"], source: "BASF",
    text: "BASF's Ludwigshafen site covers about 10 km², and its plants pipe products straight into each other. Efficient, until one pipeline goes down." },
  { id: "iphone-samsung", concept: "concentration", cases: ["FIB-016"], source: "Widely reported, 2017",
    text: "The iPhone X's OLED screens were made by Samsung, Apple's biggest smartphone rival." },
  { id: "uk-meds", concept: "concentration", cases: ["FIB-017"], source: "UK Department of Health and Social Care, 2018",
    text: "Around three quarters of the medicines used in the UK come from or via the EU, which is why Brexit sparked a medicine stockpile." },
  { id: "takata-humidity", concept: "recall", cases: ["FIB-019"], source: "NHTSA",
    text: "Takata airbags used a cheap propellant, ammonium nitrate, that slowly broke down in heat and humidity, so the danger grew with every year on the road." },
  { id: "cocoa-60", concept: "concentration", cases: ["FIB-020"], source: "International Cocoa Organization",
    text: "Just two countries, Côte d'Ivoire and Ghana, grow about 60% of the world's cocoa." },
  { id: "cocoa-tree", concept: "leadTime", cases: ["FIB-020"], source: "International Cocoa Organization",
    text: "A new cocoa tree takes three to five years to produce its first pods, so you can't simply plant your way out of a shortage." },
  { id: "east-palestine-length", concept: "transportSafety", cases: ["FIB-021"], source: "NTSB report, 2024",
    text: "The train that derailed in East Palestine, Ohio had about 150 cars and stretched nearly 3 km." },

  // --- General ---
  { id: "food-third", concept: "waste", source: "FAO, Global Food Losses and Food Waste, 2011",
    text: "Roughly one third of all food produced in the world is lost or wasted somewhere between farm and fork." },
  { id: "scm-1982", source: "Keith Oliver, Financial Times interview",
    text: "The phrase \"supply chain management\" is younger than the Walkman. Consultant Keith Oliver coined it in 1982." },
  { id: "walmart-pg", concept: "vmi", source: "Walmart / P&G partnership, late 1980s",
    text: "In the late 1980s, Walmart started sharing its sales data with P&G so P&G could refill its shelves itself, a radical idea at the time." },
  { id: "cavendish", concept: "concentration", source: "FAO; banana industry reporting",
    text: "Almost every banana in export shops is the same variety, the Cavendish. One disease could threaten the lot." },
  { id: "panama-drought", concept: "chokepoint", source: "Panama Canal Authority, 2023",
    text: "In 2023 a drought left the Panama Canal so short of water that it had to cut the number of ships allowed through each day." },
  { id: "suez-shortcut", concept: "chokepoint", cases: ["FIB-018"], source: "Suez Canal Authority",
    text: "The Suez Canal saves ships sailing between Asia and Europe from going all the way around Africa: thousands of kilometres and well over a week at sea." },
];

/* Pick a random fact, never the one shown last (remembered across reloads
   when the browser allows it). `prefer` narrows the pool, e.g. to facts
   linked to the case being viewed, falling back to all facts.
   Picking doesn't record anything: call rememberFact() once a fact is
   actually on screen (React may run a state initialiser twice in dev). */
const LAST_KEY = "fib-last-fact";
let lastShown = null;
function readLast() {
  if (lastShown) return lastShown;
  try { return localStorage.getItem(LAST_KEY); } catch { return null; }
}
export function pickFact(prefer) {
  const preferred = prefer ? FACTS.filter(prefer) : [];
  const pool = preferred.length ? preferred : FACTS;
  const last = readLast();
  const options = pool.length > 1 ? pool.filter((f) => f.id !== last) : pool;
  return options[Math.floor(Math.random() * options.length)];
}
export function rememberFact(id) {
  lastShown = id;
  try { localStorage.setItem(LAST_KEY, id); } catch { /* private mode etc. */ }
}
