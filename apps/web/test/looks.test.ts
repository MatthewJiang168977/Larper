import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const LOOKS = "components/looks";
const files = readdirSync(LOOKS, { recursive: true, encoding: "utf8" }).map((f) => join(LOOKS, f));
const code = files.filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => [f, readFileSync(f, "utf8")] as const);
const css = files.filter((f) => f.endsWith(".css")).map((f) => [f, readFileSync(f, "utf8")] as const);

// A look draws what useQuestScreen returns. Reaching the API itself would give it rules of its own.
describe("looks", () => {
  it.each(code)("%s imports nothing but types from the API client", (_, source) => {
    const values = [...source.matchAll(/import\s+(?!type\b)([^;]*?)\s+from\s+"@\/lib\/api"/g)]
      .flatMap(([, names]) => names.replace(/[{}]/g, "").split(",").map((n) => n.trim()).filter((n) => n && !n.startsWith("type ")));
    expect(values).toEqual([]);
    expect(source).not.toMatch(/\bfetch\(|import\("@\/lib\/api"\)/);
  });

  // They redraw on every frame and stutter on a phone: the cut-out edges are baked into the art.
  it.each(css)("%s has no live filters", (_, source) => {
    expect(source).not.toMatch(/(^|[\s;{])(backdrop-)?filter\s*:/);
  });
});
