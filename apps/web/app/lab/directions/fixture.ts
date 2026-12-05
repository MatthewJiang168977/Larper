// Sample content shared by all six directions. Every place, person and note here is
// invented for the prototype; none of it is real data or a real recommendation.

export type Quest = {
  id: string;
  serial: string;
  title: string; // the role-play line
  sign: string; // the short name a shop sign would carry
  place: string;
  kind: string;
  hood: string;
  walk: string;
  distance: string;
  closes: string;
  reasons: string[];
};

export const quest: Quest = {
  id: "q1",
  serial: "0417",
  title: "Find the counter under the escalator",
  sign: "Tsuru",
  place: "Tsuru Tea Counter",
  kind: "hojicha soft serve",
  hood: "Flushing",
  walk: "12 min walk",
  distance: "0.6 mi",
  closes: "closes 9pm",
  reasons: [
    "you saved two tea spots this month",
    "open now, checked in by someone tuesday",
    "you haven't been to Flushing yet",
  ],
};

export const deck: Quest[] = [
  quest,
  {
    id: "q2",
    serial: "0418",
    title: "Take four frames before last call",
    sign: "Flashbulb",
    place: "Flashbulb Room",
    kind: "photobooth bar",
    hood: "Lower East Side",
    walk: "25 min by train",
    distance: "4.1 mi",
    closes: "closes 2am",
    reasons: ["you liked a booth bar in october"],
  },
  {
    id: "q3",
    serial: "0419",
    title: "Order from the window with no sign",
    sign: "Doyers",
    place: "The Doyers Window",
    kind: "pork and chive dumplings",
    hood: "Chinatown",
    walk: "30 min by train",
    distance: "5.0 mi",
    closes: "closes 7pm",
    reasons: ["cash only, under $8"],
  },
  {
    id: "q4",
    serial: "0420",
    title: "Set one line of type by hand",
    sign: "Vine Press",
    place: "Old Vine Press",
    kind: "letterpress open studio",
    hood: "Red Hook",
    walk: "50 min by train",
    distance: "9.3 mi",
    closes: "sat only, 11am to 4pm",
    reasons: ["hours unverified"],
  },
];

export const checkIn = {
  distanceAway: "40 m away",
  note: "black sesame swirl is the move :worth-it: line was out the door by 5",
  noteAlt: "tried the yuzu one too :made-it:",
  did: ["soft serve", "bought loose hojicha"],
  skipped: ["the taiyaki stand"],
};

export const journalEntry = {
  date: "Thu, Dec 3",
  time: "4:12 pm",
  number: 17,
  reaction: "worth-it",
  open: "was open",
};

export const profile = {
  name: "moth",
  handle: "@moth.nyc",
  since: "since oct 2026",
  quests: 23,
  checkIns: 17,
  hoods: 9,
  streak: "3 thursdays in a row",
  currently: "hunting basement food courts",
  hoodList: ["Flushing", "Sunset Park", "LES", "Chinatown", "Astoria", "Red Hook", "Harlem", "Bushwick", "Jackson Hts"],
  recent: ["Tsuru Tea Counter", "Flashbulb Room", "Ridgewood Cassette Co.", "Mrs. Oh's Kimbap"],
};
