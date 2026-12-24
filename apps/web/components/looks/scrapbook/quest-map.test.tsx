import { act, render } from "@testing-library/react";
import type { StyleSpecification } from "maplibre-gl";
import { expect, it, vi } from "vitest";
import ScrapbookQuestMap from "./quest-map";

const seen = vi.hoisted(() => ({ palette: null as { style: StyleSpecification } | null, struggle: () => {}, stopped: vi.fn() }));
const map = vi.hoisted(() => ({ on: vi.fn(), off: vi.fn(), once: vi.fn(), getSource: () => undefined, getLayer: () => undefined }));
vi.mock("@/components/map/maplibre-quest-map", async () => {
  const { useEffect } = await import("react");
  return {
    default: function Today({ palette, onMap }: { palette: typeof seen.palette; onMap: (m: unknown) => void }) {
      seen.palette = palette;
      useEffect(() => onMap(map), [onMap]);
      return null;
    },
  };
});
vi.mock("./map-frames", () => ({
  watchForStruggle: (_: unknown, onStruggle: () => void) => {
    seen.struggle = onStruggle;
    return seen.stopped;
  },
}));

vi.stubGlobal("matchMedia", () => ({ matches: false }));

it("gives a struggling phone flat colors, and keeps them until the page is reloaded", () => {
  const props = { me: { lat: 40.73, lng: -73.99 }, quest: null, deck: [], selectedId: null, onSelect: () => {}, bottomInset: 0, phase: "day" as const };
  const first = render(<ScrapbookQuestMap {...props} />);
  const drawn = JSON.stringify(seen.palette!.style.layers);
  act(() => seen.struggle());
  expect(JSON.stringify(seen.palette!.style.layers)).not.toBe(drawn);
  const flat = JSON.stringify(seen.palette!.style.layers);
  expect(seen.stopped).toHaveBeenCalled();
  first.unmount();
  render(<ScrapbookQuestMap {...props} />);
  expect(JSON.stringify(seen.palette!.style.layers)).toBe(flat);
});
