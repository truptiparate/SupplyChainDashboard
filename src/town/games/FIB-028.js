export default {
  id: "FIB-028", way: "behind", map: "town", world: "savanna", calm: true,
  goods: { raw: "cobalt", box: "powerBox" },
  names: { source: "Refinery", maker: "Battery factory", idle: "No metal left", fog: "Where from?" },
  title: "What is behind the supplier?",
  watch: [
    { focus: "shops", text: "Phones and electric cars need batteries." },
    { focus: "west", text: "The batteries need a metal: cobalt. It comes from this refinery." },
    { focus: "behind", event: "fog", text: "The refinery gets it from many small mines. They are hard to see." },
  ],
  ask: {
    text: "What does the battery buyer know about the mines?",
    answer: "none",
    options: [
      { id: "all", art: "knowAll", text: "Which mine the metal comes from" },
      { id: "none", art: "knowNone", text: "Almost nothing" },
      { id: "safe", art: "knowSafe", text: "That all the mines are safe" },
    ],
  },
  see: {
    until: "mixed",
    waiting: "Watch the metal at the refinery.",
    beats: [
      { focus: "source", right: "Yes. The metal gets mixed, and nobody asks where it is from.", other: "Look: the metal gets mixed, and nobody asks where it is from." },
      { focus: "behind", text: "So if one mine is dangerous for its workers, nobody notices." },
    ],
  },
  fix: {
    focus: "behind",
    text: "Where does the buyer have to look?",
    answer: "look",
    options: [
      { id: "door", spot: "sourceDoor", text: "At the refinery" },
      { id: "look", spot: "behind", text: "At the mines behind it" },
    ],
    seen: { door: "The refinery looks fine. But where does the metal come from?" },
    working: "The fog lifts.",
    pace: 1,
    until: "looked",
    done: "Now the buyer can see every mine.",
  },
  find: {
    focus: "behind",
    text: "Which mine is not safe?",
    hint: "Compare the entrances.",
    answer: "middle",
    options: [
      { id: "left", spot: "behind0", text: "Left" },
      { id: "middle", spot: "behind1", text: "Middle" },
      { id: "right", spot: "behind2", text: "Right" },
    ],
    seen: { left: "This one has straight beams and a fence. Look at the others.", right: "This one has straight beams and a fence. Look at the others." },
    done: "The buyer helps to make it safe, instead of just walking away.",
  },
  name: { term: "Due diligence", line: "Know who is behind your supplier, and check how people work there." },
  real: {
    who: "Cobalt from the DR Congo, 2016",
    story: "Two human rights groups showed that children worked in cobalt mines, and that the work was dangerous. The cobalt went into batteries for well-known phone and car brands.",
    after: "After that, the industry worked on tracing its cobalt and checked its suppliers more often.",
    proof: [
      "Investigations published by Amnesty International and Afrewatch (2016) revealed widespread child labour, hazardous working conditions and poor supply chain transparency in cobalt mines supplying the global electronics industry.",
      "incorporated cobalt-containing batteries into finished products",
      "accelerated cobalt traceability initiatives, increased supplier audits",
    ],
  },
};
