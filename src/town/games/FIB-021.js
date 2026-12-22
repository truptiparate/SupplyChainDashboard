export default {
  id: "FIB-021", way: "sensor", map: "rail", world: "valley", calm: true, has: { sea: true },
  goods: { raw: "sacks", box: "pipes", part: "drum" },
  names: { source: "Silos", maker: "Pipe factory", idle: "No liquid left", harbour: "Goods station", stuck: "Line closed" },
  title: "A hot wheel",
  watch: [
    { focus: "maker", text: "This factory makes plastic pipes." },
    { focus: "quay", text: "Trains bring the liquid chemicals it needs." },
    { focus: "sensor", event: "hot", text: "One wheel is getting hot. Nobody on the train knows." },
  ],
  ask: {
    focus: "sensor",
    text: "What happens if nobody notices the hot wheel?",
    answer: "break",
    options: [
      { id: "cool", art: "wheelCool", text: "It cools down again" },
      { id: "break", art: "wheelBreak", text: "It breaks" },
      { id: "fast", art: "wheelFast", text: "The train gets faster" },
    ],
  },
  see: {
    event: "snap",
    until: "stuck",
    waiting: "The train rolls on.",
    focus: "canal",
    beats: [
      { focus: "canal", right: "Yes, it breaks. The train stops, and the line is closed.", other: "Look: it breaks. The train stops, and the line is closed." },
      { focus: "maker", text: "Now no train gets through to the factory." },
    ],
  },
  fix: {
    focus: "sea",
    text: "Where does a heat sensor help most?",
    answer: "sensor",
    options: [
      { id: "platform", spot: "platform", text: "At the station" },
      { id: "sensor", spot: "sensor", text: "Far before the town" },
    ],
    seen: { platform: "Here the warning comes too late. The train has passed the town." },
    build: "sensor",
    working: "The line is open again, and the sensor watches every wheel.",
    until: "caught",
    done: "The sensor found a hot wheel, and the train stopped in time.",
  },
  name: { term: "Early warning", line: "Measure early, and make sure the warning reaches the right people." },
  real: {
    who: "East Palestine, Ohio, 2023",
    story: "Part of a wheel on a freight train glowed hot for more than 20 miles. Sensors measured the heat, but their alarm was set too high, and 38 cars left the track.",
    after: "Afterwards the railway promised more sensors, and more staff who warn the train crews live.",
    proof: [
      "showed the bearing glowing red and throwing sparks for more than 20 miles before the derailment.",
      "detected elevated temperatures, but the alarm threshold was set too high to trigger an emergency stop.",
      "38 cars derailed",
      "NS promises more heat sensors along its tracks and more staff who watch the data and warn train crews live.",
    ],
  },
};
