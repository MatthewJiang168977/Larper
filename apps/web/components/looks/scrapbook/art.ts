import type { PlaceType } from "@/components/quest/place-types";
import art from "./art/art.webp";
import bath from "./art/bath.webp";
import blob from "./art/blob.webp";
import boba from "./art/boba.webp";
import book from "./art/book.webp";
import carton from "./art/carton.webp";
import cat from "./art/cat.webp";
import coffee from "./art/coffee.webp";
import disco from "./art/disco.webp";
import drink from "./art/drink.webp";
import dumpling from "./art/dumpling.webp";
import find from "./art/find.webp";
import fish from "./art/fish.webp";
import game from "./art/game.webp";
import happy from "./art/happy.webp";
import landmark from "./art/landmark.webp";
import mark from "./art/mark.webp";
import mystic from "./art/mystic.webp";
import no from "./art/no.webp";
import noodles from "./art/noodles.webp";
import pastry from "./art/pastry.webp";
import pigeon from "./art/pigeon.webp";
import pizza from "./art/pizza.webp";
import plant from "./art/plant.webp";
import plate from "./art/plate.webp";
import rstar from "./art/rstar.webp";
import serve from "./art/serve.webp";
import sleepy from "./art/sleepy.webp";
import smug from "./art/smug.webp";
import sport from "./art/sport.webp";
import stamp from "./art/stamp.webp";
import strip from "./art/strip.webp";
import taco from "./art/taco.webp";
import tape from "./art/tape.webp";
import tea from "./art/tea.webp";
import ticket from "./art/ticket.webp";

// #192's drawings, baked by scripts/bake-scrapbook.mjs. Each is its own file, so a screen
// loads only what it shows.

export type Mood = "mark" | "idle" | "smug" | "happy" | "sleepy" | "no";
export const BLOB = { mark, idle: blob, smug, happy, sleepy, no } satisfies Record<Mood, unknown>;

// Every type has its own. "star" is the type of a place with no tag in the table.
const STICKERS: Record<PlaceType, typeof serve> = {
  photo: strip, "ice-cream": serve, dumpling, fish, deli: cat, pizza, pastry, boba, tea,
  music: tape, animal: pigeon, water: stamp, grocery: carton, coffee,
  noodles, plate, drink, taco, disco, ticket, game, sport, book, art, plant, mystic, bath, find, landmark, star: rstar,
};
/** A place type's sticker. */
export const stickerFor = (type: PlaceType) => STICKERS[type];

// The bake leaves this much room around a drawing, as a share of its longer side.
const PAD = 0.07;

/** The size to draw a baked picture at so the drawing itself just fits a box, as #192's SVGs do. */
export function fit(art: { width: number; height: number }, boxW: number, boxH: number) {
  const pad = Math.max(art.width, art.height) * (PAD / (1 + 2 * PAD));
  const scale = Math.min(boxW / (art.width - 2 * pad), boxH / (art.height - 2 * pad));
  return { width: Math.round(art.width * scale), height: Math.round(art.height * scale) };
}

/** What's stuck on the poster when there's no quest. Loading has none: nothing to swap out. */
export const STATE_ART: Partial<Record<string, typeof serve>> = {
  "me-error": tape, "today-error": tape, surveying: pigeon, "survey-overdue": coffee,
  "outside-city": stamp, "outside-demo": stamp, empty: fish, onboarding: rstar,
};
