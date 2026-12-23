import type { PlaceType } from "./place-types";

// The quest's headline: one fixed line per kind of place. The owner wrote them, so they stay
// word for word, spelling and punctuation included (docs/plans/real-screens.md, "Poster lines").
// A line is a dare. It claims nothing about the place, and changes no pick and no check-in.
export const POSTER_LINES: Record<PlaceType, string> = {
  photo: "no retakes",
  "ice-cream": "get the flavor you'd never pick",
  dumpling: "order six. then six more.",
  noodles: "no talking until the bowl's empty",
  fish: "point at something and commit",
  deli: "get what the person ahead of you got",
  pizza: "eat it standing up",
  taco: "its never just taco tuesday",
  pastry: "get one for now and one for later",
  boba: "full sugar. don't flinch.",
  tea: "order the thing you can't pronounce",
  music: "find a song you've never heard",
  disco: "go before you feel ready",
  ticket: "go in knowing nothing",
  game: "lose once. demand a rematch.",
  sport: "be bad at something for an hour",
  book: "judge one by its cover",
  art: "pick the one you'd steal. don't.",
  animal: "pick a favorite. don't tell the others.",
  water: "watch one boat until it's gone",
  plant: "find the weirdest leaf",
  mystic: "ask something you already know",
  bath: "go in loud. come out quiet.",
  find: "rescue the thing nobody else wants",
  landmark: "find the oldest date on the walls",
  grocery: "buy it for the packaging",
  drink: "take the corner seat. watch the room.",
  coffee: "sit by the window. invent backstories.",
  plate: "skip the thing you always get",
  star: "lets go larp",
};
