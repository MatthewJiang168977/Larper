import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BLOB_LINES } from "@/components/looks/scrapbook/blob-lines";

const LOOKS = "components/looks";
const files = readdirSync(LOOKS, { recursive: true, encoding: "utf8" }).map((f) => join(LOOKS, f));
const code = files.filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => [f, readFileSync(f, "utf8")] as const);
const css = files.filter((f) => f.endsWith(".css")).map((f) => [f, readFileSync(f, "utf8")] as const);
// "none" switches one off. A map's layers have filters of their own, which only pick what to draw.
const LIVE_FILTER = /(?<![\w-])(-webkit-)?(backdrop-)?filter\s*[:=](?!\s*none)|(?<![\w-])(webkit)?backdropFilter\s*:|<filter\b/i;

// A look draws what useQuestScreen returns. Reaching the API itself would give it rules of its own.
describe("looks", () => {
  it.each(code)("%s imports nothing but types from the API client", (_, source) => {
    const values = [...source.matchAll(/import\s+(?!type\b)([^;]*?)\s+from\s+"@\/lib\/api"/g)]
      .flatMap(([, names]) => names.replace(/[{}]/g, "").split(",").map((n) => n.trim()).filter((n) => n && !n.startsWith("type ")));
    expect(values).toEqual([]);
    expect(source).not.toMatch(/\bfetch\(|import\("@\/lib\/api"\)/);
  });

  // They redraw on every frame and stutter on a phone: the cut-out edges are baked into the art.
  it.each([...css, ...code.filter(([f]) => !f.endsWith("map-style.ts"))])("%s has no live filters", (_, source) => {
    expect(source).not.toMatch(LIVE_FILTER);
  });
});

describe("the blob's lines", () => {
  // Its font is cut down to these (scripts/bake-scrapbook.mjs). Another letter still shows, but
  // downloads three times as much.
  it.each(Object.values(BLOB_LINES).map(([, line]) => line))("%s: only letters in its small font", (line) => {
    expect(line).toMatch(/^[a-z .,'?!]+$/);
  });
});
