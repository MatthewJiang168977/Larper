import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as api from "../../../api/src/stickers/sticker-types";
import { PLACE_TYPE_TAGS, placeTypeOf } from "./place-types";
import { POSTER_LINES } from "./poster-lines";

describe("place types", () => {
  it("are the API's, in its order, so a poster and the sticker it leads to match", () => {
    expect(PLACE_TYPE_TAGS).toEqual(api.PLACE_TYPE_TAGS);
  });

  it("go by the first row that matches, and fall back to the star", () => {
    expect(placeTypeOf(["izakaya", "ramen"])).toBe("noodles");
    expect(placeTypeOf([])).toBe("star");
    expect(placeTypeOf(["not-a-tag"])).toBe("star");
  });
});

describe("poster lines", () => {
  it("cover every place type and no extra", () => {
    expect(Object.keys(POSTER_LINES).sort()).toEqual([...api.PLACE_TYPES].sort());
    for (const extra of api.EXTRA_TYPES) expect(POSTER_LINES).not.toHaveProperty(extra);
  });

  it("are word for word what the plan says", () => {
    const plan = readFileSync(join(__dirname, "../../../../docs/plans/real-screens.md"), "utf8");
    const rows = [...plan.matchAll(/^\| `([a-z-]+)` \| (.+) \|$/gm)].map(([, type, line]) => [type, line]);
    expect(rows).toHaveLength(30);
    expect(POSTER_LINES).toEqual(Object.fromEntries(rows));
  });
});
