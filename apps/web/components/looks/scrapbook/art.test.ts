import { expect, it } from "vitest";
import { PLACE_TYPE_TAGS, placeTypeOf } from "@/components/quest/place-types";
import { stickerFor } from "./art";

// The drawings #192 named before the types had names.
const NAMED_OTHERWISE: Record<string, string> = {
  photo: "strip", "ice-cream": "serve", deli: "cat", music: "tape", animal: "pigeon", water: "stamp", grocery: "carton", star: "rstar",
};

it("gives every tag its own type's sticker, and the star only to star", () => {
  for (const [type, tags] of PLACE_TYPE_TAGS) {
    for (const tag of tags) {
      expect(JSON.stringify(stickerFor(placeTypeOf([tag]))), tag).toContain(`/${NAMED_OTHERWISE[type] ?? type}.webp`);
    }
  }
});
