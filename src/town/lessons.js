/* Chain Town: what each level says and asks. Plain data, hand-written, no logic.

   Rules (scripts/town-check.mjs enforces them):
   - a question has at most 12 words, an answer at most 6, a caption at most 14;
   - no digits in questions, answers or captions;
   - exactly one right answer, and it can be found by looking at the town or by common sense;
   - never "wrong": `seen` says what the student saw instead;
   - the real case comes last, and every claim in `real` has its sentence from the workbook in
     `proof`, word for word.
   `focus` names a camera view, `event` something that happens in the town (see EVENTS in Level.jsx),
   `until` a check from HAPPENED in sim.js. A level starts with every fix of the levels before it. */

const LEVELS = [
  {
    id: "from-farm-to-shop",
    title: "From farm to shop",
    has: { source: false, maker: false, depot: false },
    watch: [
      { focus: "shops", text: "People want a burger, but the shelves are empty." },
      { focus: "town", text: "A burger has a long trip before it gets here." },
    ],
    ask: {
      text: "Where does that trip start?",
      answer: "farm",
      options: [
        { id: "shop", art: "shopSame", text: "At the shop" },
        { id: "farm", art: "farm", text: "At the farm" },
        { id: "factory", art: "factory", text: "At the factory" },
      ],
    },
    see: {
      event: "source",
      until: "sourceOpen",
      waiting: "Let's see what comes first.",
      beats: [{ focus: "source", right: "Yes, the food grows on a farm first.", other: "Look: the food grows on a farm first." }],
    },
    fix: {
      focus: "town",
      text: "What comes next? Tap the spots in order.",
      order: ["maker", "depot"],
      options: [
        { id: "depot", spot: "plotDepot", text: "The depot stores boxes" },
        { id: "maker", spot: "plotMaker", text: "The factory packs food" },
      ],
      seen: { depot: "There are no boxes to store yet. Something comes before it." },
      then: "Good. And what comes after the factory?",
      working: "The chain is complete. Follow the trucks.",
      until: "shopsStocked",
      done: "From the farm to the shop, every step is linked.",
    },
    name: { term: "Supply chain", line: "All the steps that bring a product to you: source, make, move, sell." },
    real: {
      caseId: "FIB-007",
      head: "In real life",
      who: "KFC in the UK",
      story: "KFC's chicken takes the same trip. Farms in the UK raise it, processors cut it into portions, and a warehouse sends it out to the restaurants.",
      after: "In the next level, that warehouse gets into trouble.",
      proof: [
        "Network of UK farms supplying fresh chickens daily to KFC.",
        "Slaughterhouses and processors converting live birds to portioned fresh chicken for KFC.",
        "one warehouse in Rugby handling ALL 900 UK/Ireland stores from day 1",
      ],
    },
  },
  {
    id: "one-depot",
    title: "One road, one problem",
    watch: [
      { focus: "source", text: "Every burger starts at a farm." },
      { focus: "maker", text: "The factory turns the food into burger boxes." },
      { focus: "depot", text: "All boxes go through this one depot." },
      { focus: "shops", text: "From there, trucks bring them to the shops." },
      { focus: "crash", event: "road", text: "Crash! The road from the depot is blocked." },
    ],
    ask: {
      text: "What will happen to the shops?",
      again: "So, what happened to the shops?",
      answer: "empty",
      options: [
        { id: "same", art: "shopSame", text: "Nothing changes" },
        { id: "empty", art: "shopEmpty", text: "The shelves go empty" },
        { id: "more", art: "shopFull", text: "They get more boxes" },
      ],
    },
    see: {
      until: "shopsEmpty",
      waiting: "Let's see. Watch the shelves.",
      beats: [
        { focus: "shops", right: "You saw it coming: the shelves are empty.", other: "Look: the shelves are empty." },
        { focus: "depot", text: "There are plenty of boxes. They are stuck behind the crash." },
      ],
    },
    fix: {
      focus: "town",
      build: "build",
      text: "How can the shops get boxes again?",
      answer: "depot2",
      options: [
        { id: "source2", spot: "plotSource2", text: "Build a second farm" },
        { id: "depot2", spot: "plotDepot2", text: "Build a second depot" },
      ],
      seen: { source2: "More food, but it gets stuck too. Try the other spot." },
      working: "The new depot opens. Follow the trucks.",
      until: "shopsStocked",
      done: "The road is still blocked, but every shop has boxes again.",
    },
    name: { term: "Single point of failure", line: "When everything depends on one thing, one problem stops it all." },
    tool: { icon: "route", name: "Live map", text: "Shows every truck and every blocked road." },
    real: {
      caseId: "FIB-007",
      who: "KFC in the UK, 2018",
      story: "KFC moved all its deliveries to one depot. On the first day, crashes blocked the roads around it. More than half of the restaurants had to close.",
      after: "Afterwards, KFC went back to several depots.",
      proof: [
        "Six Bidvest warehouses replaced by one DHL depot.",
        "All outbound routes from the single Rugby depot are blocked on day one.",
        "~330–430 open of ~900 (~37–48% open)",
        "Go back to several warehouses instead of one",
      ],
    },
  },
  {
    id: "two-farms",
    title: "Fire at the farm",
    has: { depot2: true },
    watch: [
      { focus: "source", text: "The factory gets all its food from one farm." },
      { focus: "source", event: "fire", text: "Fire! The farm can't send anything now." },
    ],
    ask: {
      text: "What will happen to the factory?",
      again: "So, what happened to the factory?",
      answer: "stop",
      options: [
        { id: "stop", art: "factoryStop", text: "It has nothing to pack" },
        { id: "same", art: "factory", text: "Nothing changes" },
        { id: "fast", art: "factoryFast", text: "It packs even faster" },
      ],
    },
    see: {
      until: "makerStops",
      pace: 4,
      waiting: "Let's see. Watch the factory.",
      beats: [
        { focus: "maker", right: "You saw it coming: the factory has nothing to pack.", other: "Look: the factory has nothing to pack." },
        { focus: "town", text: "The roads are fine. The food is what is missing." },
      ],
    },
    fix: {
      focus: "west",
      build: "west",
      text: "How can the factory get food again?",
      answer: "source2",
      options: [
        { id: "trucks", spot: "sourceRoad", text: "Send more trucks" },
        { id: "source2", spot: "plotSource2", text: "Add a second farm" },
      ],
      seen: { trucks: "More trucks, but there is still no food to carry." },
      working: "A second farm starts. Follow its green trucks.",
      until: "makerWorks",
      done: "One farm is closed, and the factory still works.",
    },
    name: { term: "Two suppliers", line: "If one supplier stops, the other one keeps you going." },
    tool: { icon: "alert", name: "Supplier alert", text: "Warns you when a supplier has a problem." },
    real: {
      caseId: "FIB-001",
      who: "Nokia and Ericsson, 2000",
      story: "A fire at a Philips factory cut off the chips for two phone makers. Nokia noticed early and found other suppliers. Ericsson had only this one, and ended up about 7 million phones short.",
      after: "Ericsson later stopped making phones on its own.",
      proof: [
        "ignited a fire in a Philips Albuquerque clean room",
        "Nokia: minor delays (early detection + re-sourcing).",
        "Ericsson single-sourcing",
        "~7M-phone shortfall",
        "exit from standalone handsets (Sony Ericsson JV, Oct 2001)",
      ],
    },
  },
  {
    id: "stockroom",
    title: "Chickens on the road",
    has: { source2: true, rooms: 1 },
    watch: [
      { focus: "room", text: "This shop has a stockroom. The other two don't." },
      { focus: "flock", event: "late", text: "Chickens on the road! Every delivery is late." },
    ],
    ask: {
      text: "Which shop can stay open?",
      again: "So, which shop is still open?",
      answer: "room",
      options: [
        { id: "none", art: "shopEmpty", text: "The shops without a stockroom" },
        { id: "room", art: "shopRoom", text: "The shop with a stockroom" },
        { id: "all", art: "shopsAll", text: "All of them" },
      ],
    },
    see: {
      until: "onlyRoomOpen",
      waiting: "Let's see. Watch the shelves.",
      beats: [
        { focus: "shops", right: "Right: only the shop with a stockroom is open.", other: "Look: only the shop with a stockroom is open." },
        { focus: "room", text: "It had put some boxes aside for a day like this." },
      ],
    },
    fix: {
      focus: "shops",
      text: "How can every shop stay open next time?",
      answer: "rooms",
      options: [
        { id: "sign", spot: "signs", text: "Put up bigger signs" },
        { id: "rooms", spot: "plotRoom", text: "Give every shop a stockroom" },
      ],
      seen: { sign: "Nice signs, but the shelves are still empty." },
      working: "New stockrooms, filled with boxes.",
      until: "shopsStocked",
      done: "The trucks are still late, but every shop is open.",
    },
    name: { term: "Buffer stock", line: "A little extra stock keeps you going when a delivery is late." },
    tool: { icon: "package", name: "Stock sensor", text: "Shows how much is left at every stop." },
    real: {
      caseId: "FIB-009",
      who: "Toyota, 1997",
      story: "A fire stopped the only factory that made one small valve for Toyota's cars. Toyota had just two to three days of valves in store. All 20 of its assembly plants in Japan were affected.",
      after: "More than 200 suppliers then found their own way to make the valve.",
      proof: [
        "Aisin was the SOLE SOURCE of P-valves for ALL Toyota vehicles.",
        "JIT left only ~2–3 days of buffer.",
        "All 20 Toyota assembly plants in Japan",
        "Let 200+ suppliers find their own way to make the valve",
      ],
    },
  },
  {
    id: "a-little-more",
    title: "Just a little more",
    has: { rooms: 3 },
    watch: [
      { focus: "shops", text: "One day, the shops sell a few more burgers." },
      { focus: "shops", event: "order", text: "So they order a little more, just in case." },
    ],
    ask: {
      text: "How much will the farm be asked for?",
      again: "So, how much was the farm asked for?",
      answer: "far",
      options: [
        { id: "less", art: "pileNone", text: "Less than before" },
        { id: "bit", art: "pileSmall", text: "A little more" },
        { id: "far", art: "pileHuge", text: "Far more" },
      ],
    },
    see: {
      event: "bull",
      until: "flooded",
      waiting: "Watch the order travel back to the farm.",
      pace: 1.3,
      focus: "town",
      beats: [
        { focus: "west", right: "You saw it coming: far too much, everywhere.", other: "Look: far too much, everywhere." },
        { focus: "town", text: "Every stop added a bit more. Nobody saw the real sales." },
      ],
    },
    fix: {
      focus: "town",
      text: "How can everyone order the right amount?",
      answer: "shared",
      options: [
        { id: "barn", spot: "sourceYard", text: "Build a bigger barn" },
        { id: "shared", spot: "plotShared", text: "Show everyone the shops' sales" },
      ],
      seen: { barn: "Now there is room for even more leftovers." },
      working: "Now every stop sees what the shops really sell.",
      until: "calm",
      pace: 1,
      done: "Everyone orders what is sold. The piles are gone.",
    },
    name: { term: "Bullwhip effect", line: "A small change at the shop grows bigger with every step back." },
    tool: { icon: "trendUp", name: "Shared sales", text: "Shows every stop what the shops really sell." },
    real: {
      caseId: "FIB-010",
      who: "Cisco, 2001",
      story: "Cisco makes equipment for the internet. Customers likely ordered more than they needed, and some ordered the same thing from several makers. Then the orders stopped, and Cisco had to write off $2.25 billion of stock.",
      after: "Today, a shared view of real sales helps to avoid this.",
      proof: [
        "inferred from the outcome",
        "Double-ordering — customers ordered from multiple vendors for the same equipment",
        "Orders placed under speculative/double-ordering conditions were cancelled en masse.",
        "Cisco wrote off $2.25 billion of stock.",
        "Build one shared online system showing real demand",
      ],
    },
  },
  {
    id: "narrow-canal",
    title: "The narrow canal",
    has: { shared: true, sea: true },
    watch: [
      { focus: "quay", text: "The cheese for the burgers comes by ship." },
      { focus: "canal", text: "Every ship has to pass through this narrow canal." },
      { focus: "canal", event: "canal", text: "Oh no! A ship got stuck in the canal." },
    ],
    ask: {
      focus: "canal",
      text: "What will the other ships do?",
      again: "So, what did the other ships do?",
      answer: "wait",
      options: [
        { id: "pass", art: "shipPass", text: "Sail past it" },
        { id: "wait", art: "shipWait", text: "Wait in a long line" },
        { id: "jump", art: "shipJump", text: "Jump over it" },
      ],
    },
    see: {
      until: "shipsWait",
      waiting: "Let's see. Watch the ships.",
      beats: [
        { focus: "canal", right: "You saw it coming: the ships wait in line.", other: "Look: the ships wait in line." },
        { focus: "quay", text: "No ship brings cheese, so the factory will soon stop." },
      ],
    },
    fix: {
      focus: "sea",
      build: "sea",
      text: "How can the cheese still get here?",
      answer: "route2",
      options: [
        { id: "port", spot: "harbour", text: "Build a bigger harbour" },
        { id: "route2", spot: "plotRoute2", text: "Take the long way around" },
      ],
      seen: { port: "A bigger harbour, but no ship gets there." },
      working: "The ships turn. It takes longer, but it works.",
      until: "shipRound",
      pace: 3.4,
      done: "The canal is still blocked, but the cheese arrives.",
    },
    name: { term: "Chokepoint", line: "A narrow spot that everything has to pass through." },
    tool: { icon: "ship", name: "Route tracking", text: "Follows every ship and finds another way." },
    real: {
      caseId: "FIB-018",
      who: "The Suez Canal, 2021",
      story: "A giant container ship got stuck in the Suez Canal and blocked it for 6 days. More than 430 ships had to wait at both ends.",
      after: "The way around it goes past southern Africa.",
      proof: [
        "loses directional control in the single-lane southern section of the Suez Canal",
        "The canal was blocked for 6 days (23–29 March 2021).",
        "more than 430 ships waiting at both ends",
        "Send ships around southern Africa instead",
      ],
    },
  },
  {
    id: "which-box",
    title: "Which box was it?",
    has: { route2: true },
    watch: [
      { focus: "ill", event: "sick", text: "Oh dear. A customer feels ill after lunch." },
      { focus: "shops", text: "One bad box did it, but all boxes look the same." },
    ],
    ask: {
      text: "Which boxes have to go?",
      again: "So, which boxes had to go?",
      answer: "all",
      options: [
        { id: "one", art: "boxOne", text: "Only the bad one" },
        { id: "all", art: "boxAll", text: "All of them" },
        { id: "none", art: "boxNone", text: "None of them" },
      ],
    },
    see: {
      event: "ill",
      until: "shopsEmpty",
      pace: 1,
      waiting: "Let's see what the shops do.",
      beats: [
        { focus: "shops", right: "Right: all of them, because nobody can tell.", other: "Look: all of them, because nobody can tell." },
        { focus: "west", text: "And nobody knows which farm the bad food came from." },
      ],
    },
    fix: {
      focus: "town",
      text: "How can we find the bad boxes faster?",
      answer: "codes",
      options: [
        { id: "bins", spot: "shopYard", text: "Buy more rubbish bins" },
        { id: "codes", spot: "makerGate", text: "Put a code on every box" },
      ],
      seen: { bins: "Now there is room to throw even more away." },
      working: "Every box gets a sticker in its farm's colour.",
      until: "shopsStocked",
      done: "Only the orange boxes have to go. The rest can stay.",
    },
    find: {
      focus: "west",
      text: "The bad box has an orange sticker. Which farm sent it?",
      hint: "Look at the flags on the farms.",
      answer: "source2",
      options: [
        { id: "farm", spot: "sourceFlag", text: "This farm" },
        { id: "source2", spot: "source2Flag", text: "This farm" },
      ],
      seen: { farm: "This farm's flag is blue. Follow the orange one." },
      done: "Found it! Now that farm can solve the problem.",
    },
    name: { term: "Traceability", line: "You can follow every box back to where it came from." },
    tool: { icon: "search", name: "Batch codes", text: "Tells you where every single box came from." },
    real: {
      caseId: "FIB-041",
      who: "Jif peanut butter, 2022",
      story: "In the US, 21 people became ill. Lab tests and product tracing led back to peanut butter from one factory in Kentucky.",
      after: "The company then called back the peanut butter made there from October 2021 to May 2022.",
      proof: [
        "21 people became ill",
        "FDA and CDC traced the outbreak to peanut butter made at Jif's Lexington, Kentucky plant, using case data, lab tests and product tracing.",
        "J.M. Smucker recalled peanut butter manufactured from 1 October 2021 to 20 May 2022",
      ],
    },
  },
  {
    id: "screen-says-full",
    title: "Full, says the screen",
    has: { codes: true },
    watch: [
      { focus: "shop0", event: "blind", text: "Some boxes got lost. This shelf is empty." },
      { focus: "shop0", text: "But the screen still says the shop is full." },
    ],
    ask: {
      text: "Will a truck bring new boxes?",
      again: "So, did a truck bring new boxes?",
      answer: "no",
      options: [
        { id: "yes", art: "truckGo", text: "Yes, right away" },
        { id: "no", art: "truckSleep", text: "No, the screen says full" },
        { id: "two", art: "truckTwo", text: "Yes, two at once" },
      ],
    },
    see: {
      until: "shopForgotten",
      waiting: "Let's see. Watch the road to the shop.",
      beats: [
        { focus: "shop0", right: "You saw it coming: people wait, and no truck comes.", other: "Look: people wait, and no truck comes." },
        { focus: "depot", text: "The depot has plenty. Nobody knows that the shop needs some." },
      ],
    },
    fix: {
      focus: "north",
      text: "How can the screen show the truth?",
      answer: "tags",
      options: [
        { id: "year", spot: "shop0Yard", text: "Count once a year" },
        { id: "tags", spot: "depotYard", text: "Put a tag on every box" },
      ],
      seen: { year: "Good for one day. Then boxes get lost again." },
      working: "The tags find the lost boxes, and a truck comes.",
      until: "firstStocked",
      done: "The screen and the shelf say the same again.",
    },
    name: { term: "Stock visibility", line: "Everyone sees what is really on the shelf, right now." },
    tool: { icon: "zap", name: "Radio tags", text: "Every box tells the screen where it is." },
    real: {
      caseId: "FIB-002",
      who: "Zara's clothes shops",
      story: "In Zara's shops, only about 65% of the stock data was right. Then every item got a small radio tag, called RFID. After that it was about 99%.",
      after: "Now Zara can see every single item, at any moment.",
      proof: [
        "Store-level data blindness (~65% accuracy)",
        "Put a reusable radio tag (RFID) on every item",
        "Accuracy ~65% → ~99%",
        "Item-level real-time visibility",
      ],
    },
  },
  {
    id: "big-storm",
    title: "The big storm",
    has: { tags: true },
    watch: [
      { focus: "crash", event: "storm", text: "A storm! The road is blocked, but you have two depots." },
      { focus: "west", event: "fire", text: "Lightning hits a farm, but you have two farms." },
      { focus: "town", event: "screens", text: "Then every screen in town goes dark." },
    ],
    ask: {
      text: "What will the trucks do without the screens?",
      again: "So, what did the trucks do?",
      answer: "still",
      options: [
        { id: "drive", art: "truckGo", text: "Drive on as before" },
        { id: "fast", art: "truckTwo", text: "Drive even faster" },
        { id: "still", art: "truckSleep", text: "Stand still" },
      ],
    },
    see: {
      event: "dark",
      until: "trucksStop",
      pace: 1,
      focus: "town",
      waiting: "Let's see. Watch the trucks.",
      beats: [
        { focus: "town", right: "You saw it coming: nobody knows where to drive.", other: "Look: they stand still. Nobody knows where to drive." },
        { focus: "depot", text: "The boxes are here. The information is gone." },
      ],
    },
    fix: {
      focus: "north",
      build: "north",
      text: "How can the screens come back?",
      answer: "backup",
      options: [
        { id: "screens", spot: "depotYard", text: "Buy new screens" },
        { id: "backup", spot: "vault", text: "Use the saved copy" },
      ],
      seen: { screens: "New screens, but nothing on them. The data is gone." },
      working: "The saved copy starts. The screens light up again.",
      until: "trucksGo",
      done: "The storm is still here, and the town keeps running.",
    },
    name: { term: "Resilience", line: "Problems will come. A chain that is prepared gets going again." },
    tool: { icon: "shield", name: "Offline backup", text: "A saved copy that no virus can reach." },
    real: {
      caseId: "FIB-005",
      who: "Maersk, 2017",
      story: "A computer virus spread through the shipping company Maersk within hours, and its ports shut down. One copy of the data had survived, in Ghana.",
      after: "Without that copy, it would have taken months to recover, not days.",
      proof: [
        "One infected computer in Odessa, Ukraine spread to Maersk's entire global network within hours.",
        "port facilities shut down worldwide",
        "Bring the one surviving server copy from Ghana to London",
        "Without the Ghana backup, recovery would have taken months, not days.",
      ],
    },
  },
];

/* Every level starts in the town the levels before it have left behind. */
let has = {};
export const LESSONS = LEVELS.map((l, i) => {
  if (i === 1) has = {};
  if (i > 0) has = { ...has, ...l.has };
  return { ...l, n: i + 1, has: i ? has : l.has, fixes: l.fix.order || [l.fix.answer] };
});
export const ALL_FIXES = { depot2: true, source2: true, rooms: 3, shared: true, sea: true, route2: true, codes: true, tags: true, backup: true };
export const TOOLS = LESSONS.filter((l) => l.tool).map((l) => ({ ...l.tool, n: l.n, id: l.id }));

export const lessonById = (id) => LESSONS.find((l) => l.id === id) || null;
/* The level that teaches with this case (KFC has two: take the one where something breaks). */
export const lessonForCase = (caseId) => LESSONS.filter((l) => l.real.caseId === caseId).pop() || null;

/* ---- Free play: what can go wrong, what helps against it, and one line for each outcome ---- */
export const TROUBLES = [
  { key: "road", icon: "truck", name: "Block a road", guard: "depot2", ok: "One road is blocked. The second depot takes over.", bad: "One road is blocked, and it is the only way to the shops." },
  { key: "halt", icon: "zap", name: "Burn a farm", guard: "source2", ok: "One farm is closed. The second farm keeps the factory going.", bad: "The only farm is closed. Soon there is nothing to pack." },
  { key: "late", icon: "clock", name: "Hold up the trucks", guard: "rooms", ok: "Deliveries are late. The stockrooms help until they arrive.", bad: "Deliveries are late, and the shops have nothing put aside." },
  { key: "bull", icon: "trendUp", name: "Order a bit more", guard: "shared", ok: "Everyone sees the real sales, so nobody orders too much.", bad: "Every stop orders a bit more than the one before. Look at the farm." },
  { key: "canal", icon: "ship", name: "Block the canal", guard: "route2", ok: "The canal is blocked. The ships take the long way around.", bad: "The canal is blocked. When the cheese runs out, the factory stops." },
  { key: "bad", icon: "alert", name: "Send a bad box", guard: "codes", ok: "The codes show which boxes are bad. The rest can stay.", bad: "All boxes look the same, so all of them have to go." },
  { key: "blind", icon: "search", name: "Lose some boxes", guard: "tags", ok: "The tags notice it, and a truck brings new boxes.", bad: "The screen still says full, so no truck comes to that shop." },
  { key: "dark", icon: "file", name: "Switch off the screens", guard: "backup", ok: "The saved copy takes over, and the trucks keep driving.", bad: "The screens are dark. Nobody knows where to drive." },
];
export const GUARDS = { depot2: "Second depot", source2: "Second farm", rooms: "Stockrooms", shared: "Shared sales", route2: "Way around", codes: "Codes", tags: "Tags", backup: "Saved copy" };
