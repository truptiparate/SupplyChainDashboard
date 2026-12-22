export default {
  id: "FIB-012", way: "source", map: "town", world: "tropical",
  goods: { raw: "avocado", box: "avocadoBox" },
  names: { source: "Orchards", source2: "Second region", maker: "Packing house", idle: "Nothing to pack", halt: "No checks" },
  title: "All from one region",
  watch: [
    { focus: "source", text: "These avocados all grow in one region." },
    { focus: "west", text: "Inspectors check them there. Only then may the trucks leave." },
    { focus: "source", event: "closed", text: "Today it is too dangerous for the inspectors. The checks stop." },
  ],
  ask: {
    text: "What happens to the avocados in the orchards?",
    answer: "stay",
    options: [
      { id: "go", art: "truckGo", text: "They travel without a check" },
      { id: "stay", art: "gateShut", text: "They have to stay there" },
      { id: "more", art: "pileHuge", text: "Even more of them travel" },
    ],
  },
  see: {
    until: "shopsEmpty",
    pace: 4.5,
    waiting: "Let's see. Watch the shops.",
    beats: [{ focus: "shops", right: "Yes: no check, no trip. The shelves are empty.", other: "Look: no check, no trip. The shelves are empty." }],
  },
  fix: {
    focus: "west",
    text: "How can the shops still get avocados when this region stops?",
    answer: "source2",
    options: [
      { id: "source2", spot: "plotSource2", text: "Buy from a second region" },
      { id: "barn", spot: "sourceDoor", text: "Make these orchards bigger" },
    ],
    seen: { barn: "Bigger, but in the same region. They stay closed as well." },
    working: "The second region starts to deliver.",
    pace: 4,
    until: "shopsStocked",
    done: "One region is still closed, but the shops have avocados again.",
  },
  name: { term: "Diversification", line: "Buy from more than one region, so one closed region does not stop you." },
  real: {
    who: "Avocados from Mexico",
    story: "Most avocados in the US come from one Mexican state, Michoacán. In June 2024 two US inspectors were attacked there, and the checks stopped for more than a week.",
    after: "The price of a carton rose by 40%. Buying from several regions and countries is one of the answers.",
    proof: [
      "Mexico supplies ~80–90% of US avocados. Michoacán state alone produces ~73% of Mexico's output.",
      "June 2024: Two USDA APHIS inspectors were assaulted and detained at a police roadblock in Aranza, Michoacán during a protest. USDA suspended all avocado AND mango inspections for 1+ week. Carton prices rose 40% within days",
      "Buy avocados from several regions and countries",
    ],
  },
};
