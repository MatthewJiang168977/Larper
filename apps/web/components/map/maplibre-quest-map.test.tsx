import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StyleSpecification } from "maplibre-gl";
import type { DeckItem, QuestView } from "@/lib/api";
import { haloDiameterPx } from "./accuracy-halo";
import LarperOsQuestMap from "./larper-os-quest-map";
import MapLibreQuestMap, { inView, leadCamera, MAX_PITCH, resetCamera, sheetPadding, viewCamera } from "./maplibre-quest-map";
import type { QuestMapProps } from "./quest-map";

// The component loads maplibre-gl with a dynamic import(). The first one in a cold test
// worker can take over a second, Testing Library's default wait for findBy/waitFor.
configure({ asyncUtilTimeout: 5000 });

// --- a stand-in for maplibre-gl: no WebGL, just the calls the component makes ---------

const fake = vi.hoisted(() => {
  const toggle = () => ({ enable: vi.fn(), disable: vi.fn() });
  const rotation = () => ({ enableRotation: vi.fn(), disableRotation: vi.fn() });

  class FakeMap {
    zoom = 15.6;
    listeners = new Map<string, Set<() => void>>();
    container: HTMLElement;
    dragRotate = toggle();
    touchPitch = toggle();
    touchZoomRotate = rotation();
    keyboard = rotation();
    addControl = vi.fn();
    easeTo = vi.fn();
    flyTo = vi.fn();
    jumpTo = vi.fn();
    remove = vi.fn();
    cameraForBounds = vi.fn(() => ({ center: [-73.99, 40.73], zoom: 16 }));
    // Where a coordinate lands on screen; tests set it to put a pin under the sheet.
    projected = { x: 200, y: 300 };
    project = vi.fn(() => this.projected);
    moving = false;
    isMoving = () => this.moving;
    bearing = 29;
    getBearing = () => this.bearing;
    setMaxPitch = vi.fn();
    // The style's layers, once it has loaded (tests clear it to stand in for "not yet").
    layers: Set<string> = new Set(["buildings-3d", "buildings-2d"]);
    getLayer = vi.fn((id: string) => (this.layers.has(id) ? { id } : undefined));
    setLayoutProperty = vi.fn();
    setPaintProperty = vi.fn();
    setLight = vi.fn();
    onceListeners = new Map<string, (() => void)[]>();
    once(event: string, fn: () => void) {
      this.onceListeners.set(event, [...(this.onceListeners.get(event) ?? []), fn]);
    }
    fireOnce(event: string) {
      const fns = this.onceListeners.get(event) ?? [];
      this.onceListeners.delete(event);
      fns.forEach((fn) => fn());
    }
    opts: { container: HTMLElement; style: StyleSpecification; maxPitch?: number; bearing?: number; pitch?: number };
    constructor(opts: FakeMap["opts"]) {
      this.opts = opts;
      this.container = opts.container;
      state.maps.push(this);
    }
    getZoom() {
      return this.zoom;
    }
    getContainer() {
      return this.container;
    }
    on(event: string, fn: () => void) {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event)!.add(fn);
    }
    off(event: string, fn: () => void) {
      this.listeners.get(event)?.delete(fn);
      const pending = this.onceListeners.get(event);
      if (pending) this.onceListeners.set(event, pending.filter((entry) => entry !== fn));
    }
    fire(event: string) {
      this.listeners.get(event)?.forEach((fn) => fn());
    }
  }

  class FakeMarker {
    el: HTMLElement;
    constructor(public opts: { element: HTMLElement; pitchAlignment?: string; rotationAlignment?: string }) {
      this.el = opts.element;
      state.markers.push(this);
    }
    setLngLat() {
      return this;
    }
    setOffset = vi.fn();
    addTo(map: FakeMap) {
      map.container.appendChild(this.el);
      return this;
    }
    remove() {
      this.el.remove();
    }
    getElement() {
      return this.el;
    }
  }

  class LngLatBounds {
    extend() {
      return this;
    }
  }

  const state = { maps: [] as FakeMap[], markers: [] as FakeMarker[], FakeMap, FakeMarker, LngLatBounds };
  return state;
});

vi.mock("maplibre-gl", () => ({
  Map: fake.FakeMap,
  Marker: fake.FakeMarker,
  LngLatBounds: fake.LngLatBounds,
  NavigationControl: vi.fn(),
  setWorkerUrl: vi.fn(),
}));

// --- fixtures -------------------------------------------------------------------

const reasons = { liked: [], rarest: null, indie: false };
const place = (id: string, name: string) => ({
  id,
  name,
  lat: 40.731,
  lng: -73.997,
  category: "cafe",
  tags: [],
  distanceM: 100,
  website: null,
  instagram: null,
  phone: null,
});
const quest: QuestView = { id: "q1", status: "offered", score: 1, reasons, createdAt: "", place: place("p1", "Cafe Uno") };
const deck: DeckItem[] = [{ score: 0.5, reasons, place: place("p2", "Bar Dos") }];
const props = (over: Partial<QuestMapProps> = {}): QuestMapProps => ({
  me: { lat: 40.7295, lng: -73.9965, accuracyM: 40 },
  quest,
  deck,
  selectedId: "p1",
  onSelect: vi.fn(),
  bottomInset: 280,
  ...over,
});

const map = () => fake.maps.at(-1)!;
// The map gets ready after an async import, outside act(), so React can put the render
// on screen, the toggle and compass included, before it runs that render's effects: the
// pins, the first fly-to, the compass's rotate listener. They all run together, and the
// rotate listener's effect comes last, so once it is there, the rest are too. (Waiting
// only for the toggle made tests flaky under load: they fired events or checked calls
// before the effects had run. A pin is enough on its own: the effects make the pins.)
const mapReady = () => waitFor(() => expect(map()?.listeners.get("rotate")?.size).toBeGreaterThan(0));
const toggleButton = async () => {
  const button = await screen.findByRole("button", { name: /^Switch to/ });
  await mapReady();
  return button;
};
// "You are here" (the halo, then the dot). Its own effect adds them after the map is
// ready, so the toggle can be on screen a moment before they are: wait for them.
const youAreHere = () =>
  waitFor(() => {
    const halo = document.querySelector<HTMLElement>('[data-testid="me-halo"]');
    const dot = document.querySelector<HTMLElement>(".pin-me");
    expect(halo && dot).toBeTruthy();
    return { halo: halo!, dot: dot! };
  });

beforeEach(() => {
  fake.maps.length = 0;
  fake.markers.length = 0;
});

describe("live map palette", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2026-06-22T01:04:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([false, true])("switches to night without moving the map (reduced motion: %s)", async (reducedMotion) => {
    vi.stubGlobal("matchMedia", vi.fn((media: string) => ({
      media,
      matches: reducedMotion && media === "(prefers-reduced-motion: reduce)",
    })));
    const { container } = render(<LarperOsQuestMap {...props()} />);
    await act(async () => { await vi.dynamicImportSettled(); });
    const instance = map();
    const pin = screen.getByRole("button", { name: "Cafe Uno" });
    const toggle = screen.getByRole("button", { name: "Switch to flat 2D view" });
    fireEvent.click(toggle);
    pin.focus();
    expect(instance.setLayoutProperty).toHaveBeenCalledWith("buildings-3d", "visibility", "none");
    instance.setLayoutProperty.mockClear();
    instance.flyTo.mockClear();
    instance.easeTo.mockClear();
    instance.jumpTo.mockClear();
    expect(container.querySelector('[data-map-palette]')?.getAttribute('data-map-palette')).toBe('dusk');

    act(() => { vi.advanceTimersByTime(59_999); });
    expect(instance.setPaintProperty).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });

    expect(instance.opts.style.transition).toEqual({ duration: 0, delay: 0 });
    expect(instance.setPaintProperty).toHaveBeenCalledWith("paper", "background-color", "#251e29");
    expect(instance.setLight).toHaveBeenCalledWith(expect.objectContaining({ color: "#b9e3e6" }));
    expect(container.querySelector("[data-map-palette='night']")).toBeTruthy();
    expect(fake.maps).toEqual([instance]);
    expect(instance.remove).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cafe Uno" })).toBe(pin);
    expect(pin.dataset.selected).toBe("true");
    expect(document.activeElement).toBe(pin);
    expect(toggle.getAttribute("aria-label")).toBe("Switch to 3D view");
    expect(instance.setLayoutProperty).not.toHaveBeenCalled();
    expect(instance.flyTo).not.toHaveBeenCalled();
    expect(instance.easeTo).not.toHaveBeenCalled();
    expect(instance.jumpTo).not.toHaveBeenCalled();
  });

  it.each([false, true])("blends colors minute by minute mid-phase, never when reduced motion is on (%s)", async (reducedMotion) => {
    vi.setSystemTime(new Date("2026-06-22T00:40:00Z")); // 8:40 pm: dusk, easing toward night
    vi.stubGlobal("matchMedia", vi.fn((media: string) => ({
      media,
      matches: reducedMotion && media === "(prefers-reduced-motion: reduce)",
    })));
    render(<LarperOsQuestMap {...props()} />);
    await act(async () => { await vi.dynamicImportSettled(); });
    const instance = map();
    instance.setPaintProperty.mockClear();
    act(() => { vi.advanceTimersByTime(60_000); });
    const paper = instance.setPaintProperty.mock.calls.filter(([id, prop]) => id === "paper" && prop === "background-color");
    if (reducedMotion) {
      expect(instance.setPaintProperty).not.toHaveBeenCalled();
    } else {
      expect(paper).toHaveLength(1);
      expect(paper[0][2]).not.toBe("#F2A58F");
      expect(paper[0][2]).not.toBe("#251e29");
    }
    expect(instance.setLight).toHaveBeenCalledWith(expect.objectContaining({ anchor: "map" }));
    expect(fake.maps).toEqual([instance]); // the map is never rebuilt
  });

  it("catches up on tab return and waits for style layers", async () => {
    const { unmount } = render(<LarperOsQuestMap {...props()} />);
    await act(async () => { await vi.dynamicImportSettled(); });
    const instance = map();
    instance.layers.clear();

    vi.setSystemTime(new Date("2026-06-22T02:00:00Z"));
    fireEvent(document, new Event("visibilitychange"));
    expect(instance.setPaintProperty).not.toHaveBeenCalled();

    instance.layers.add("buildings-3d");
    act(() => { instance.fireOnce("style.load"); });
    expect(instance.setPaintProperty).toHaveBeenCalledWith("paper", "background-color", "#251e29");

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("map markers", () => {
  it("marks the quest with a flag icon (no '!'), labelled with the place's name", async () => {
    render(<MapLibreQuestMap {...props()} />);
    const pin = await screen.findByRole("button", { name: "Cafe Uno" });
    expect(pin.querySelector('svg[data-icon="flag"]')).toBeTruthy();
    expect(pin.querySelectorAll("svg path")).toHaveLength(2); // pole + pennant
    expect(pin.textContent).toBe("");
  });

  it("gives every pin a 44 px hit area", async () => {
    render(<MapLibreQuestMap {...props()} />);
    expect((await screen.findByRole("button", { name: "Cafe Uno" })).classList).toContain("hit-target");
    expect(screen.getByRole("button", { name: "Bar Dos" }).classList).toContain("hit-target");
  });

  it("spreads coincident pins, selects each directly and lets them return to their anchors on zoom", async () => {
    const onSelect = vi.fn();
    render(<MapLibreQuestMap {...props({ onSelect })} />);
    const flag = await screen.findByRole("button", { name: "Cafe Uno" });
    const lead = screen.getByRole("button", { name: "Bar Dos" });
    const leadMarker = fake.markers.find(({ el }) => el.contains(lead))!;
    const flagMarker = fake.markers.find(({ el }) => el.contains(flag))!;
    expect(flagMarker.setOffset).not.toHaveBeenCalled();
    expect(leadMarker.setOffset).toHaveBeenLastCalledWith([0, -56]);
    fireEvent.click(lead, { clientX: 200, clientY: 244, detail: 1 });
    expect(onSelect).toHaveBeenLastCalledWith("p2");
    fireEvent.click(flag);
    expect(onSelect).toHaveBeenLastCalledWith("p1");
    map().project.mockReturnValueOnce({ x: 200, y: 300 }).mockReturnValueOnce({ x: 300, y: 300 });
    map().fire("move");
    expect(leadMarker.setOffset).toHaveBeenLastCalledWith([0, 0]);
  });

  it("sizes the halo from the reading's accuracy, flat on the map, and re-measures on zoom", async () => {
    render(<MapLibreQuestMap {...props()} />);
    const { halo } = await youAreHere();
    expect(halo.hidden).toBe(false);
    expect(halo.style.width).toBe(`${haloDiameterPx(40, 40.7295, 15.6)}px`);
    expect(halo.style.height).toBe(halo.style.width);
    expect(fake.markers.find((m) => m.el === halo)?.opts).toMatchObject({ pitchAlignment: "map", rotationAlignment: "map" });

    act(() => {
      map().zoom = 17;
      map().fire("zoom");
    });
    expect(halo.style.width).toBe(`${haloDiameterPx(40, 40.7295, 17)}px`);
  });

  it("follows a sharper reading, and hides the halo when there is no accuracy (demo spot)", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    const { halo } = await youAreHere();
    rerender(<MapLibreQuestMap {...props({ me: { lat: 40.7295, lng: -73.9965, accuracyM: 8 } })} />);
    expect(halo.style.width).toBe(`${haloDiameterPx(8, 40.7295, 15.6)}px`);

    rerender(<MapLibreQuestMap {...props({ me: { lat: 40.7308, lng: -73.9973 } })} />);
    expect(halo.hidden).toBe(true);
  });

  it("draws the dot above the halo", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await youAreHere();
    const order = [...map().container.children].map((el) => el.firstElementChild?.className || el.className);
    expect(order.indexOf("pin-me-halo")).toBeLessThan(order.indexOf("pin-me"));
  });
});

describe("pins from the keyboard", () => {
  const deck3: DeckItem[] = [
    { score: 0.5, reasons, place: place("p2", "Bar Dos") },
    { score: 0.4, reasons, place: place("p3", "Tres Cafe") },
  ];
  const pin = (name: string) => screen.getByRole("button", { name });
  // Re-renders with whatever the map last selected, as the page does.
  const controlled = async (selectedId = "p1") => {
    const onSelect = vi.fn();
    const view = render(<MapLibreQuestMap {...props({ deck: deck3, selectedId, onSelect })} />);
    await screen.findByRole("button", { name: "Cafe Uno" });
    onSelect.mockImplementation((id: string) => view.rerender(<MapLibreQuestMap {...props({ deck: deck3, selectedId: id, onSelect })} />));
    return onSelect;
  };
  const tabStops = () => ["Cafe Uno", "Bar Dos", "Tres Cafe"].filter((n) => pin(n).tabIndex === 0);

  it("are one Tab stop: the selected pin, which follows the selection", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props({ deck: deck3 })} />);
    await screen.findByRole("button", { name: "Cafe Uno" });
    expect(tabStops()).toEqual(["Cafe Uno"]);
    expect(pin("Bar Dos").tabIndex).toBe(-1);
    rerender(<MapLibreQuestMap {...props({ deck: deck3, selectedId: "p3" })} />);
    expect(tabStops()).toEqual(["Tres Cafe"]);
    // Nothing selected (the day's quest done): still one stop, the first pin.
    rerender(<MapLibreQuestMap {...props({ deck: deck3, selectedId: null })} />);
    expect(tabStops()).toEqual(["Cafe Uno"]);
  });

  it("arrow keys move focus and the selection together, quest first then the leads, wrapping", async () => {
    const onSelect = await controlled();
    pin("Cafe Uno").focus();
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

    press("ArrowRight");
    expect(document.activeElement).toBe(pin("Bar Dos"));
    expect(onSelect).toHaveBeenLastCalledWith("p2");
    expect(tabStops()).toEqual(["Bar Dos"]);
    press("ArrowDown");
    expect(document.activeElement).toBe(pin("Tres Cafe"));
    press("ArrowRight"); // wraps
    expect(document.activeElement).toBe(pin("Cafe Uno"));
    press("ArrowLeft"); // and back
    expect(document.activeElement).toBe(pin("Tres Cafe"));
    press("Home");
    expect(document.activeElement).toBe(pin("Cafe Uno"));
    press("End");
    expect(document.activeElement).toBe(pin("Tres Cafe"));
    expect(onSelect).toHaveBeenLastCalledWith("p3");
  });

  it("keeps the arrow keys from panning the map (it listens on the pins' parent)", async () => {
    await controlled();
    const panned = vi.fn();
    map().getContainer().addEventListener("keydown", panned);
    pin("Cafe Uno").focus();
    const e = fireEvent.keyDown(pin("Cafe Uno"), { key: "ArrowRight" });
    expect(e).toBe(false); // default prevented
    expect(panned).not.toHaveBeenCalled();
    // Other keys still reach the map (+/- zoom), and Enter/Space stay the button's.
    fireEvent.keyDown(document.activeElement!, { key: "+" });
    expect(panned).toHaveBeenCalledTimes(1);
  });

  it("pans to a pin that takes focus off screen, keeping zoom, tilt and bearing", async () => {
    await controlled();
    await waitFor(() => expect(map().flyTo).toHaveBeenCalled());
    const el = map().getContainer();
    Object.defineProperty(el, "clientHeight", { configurable: true, value: 800 });
    Object.defineProperty(el, "clientWidth", { configurable: true, value: 400 });

    map().projected = { x: 200, y: 300 }; // in view: left alone
    pin("Cafe Uno").focus();
    expect(map().easeTo).not.toHaveBeenCalled();

    pin("Cafe Uno").blur();
    map().projected = { x: -150, y: 300 }; // panned away
    pin("Cafe Uno").focus();
    expect(map().easeTo).toHaveBeenCalledTimes(1);
    const call = map().easeTo.mock.calls[0][0];
    expect(call).toMatchObject({ center: [-73.997, 40.731], padding: sheetPadding(280, 800) });
    expect(call).not.toHaveProperty("zoom");
    expect(call).not.toHaveProperty("pitch");
  });
});

describe("map credit", () => {
  // MapLibre's corner for the attribution control (the stand-in map has none).
  const corner = async () => {
    await toggleButton();
    const el = document.createElement("div");
    el.className = "maplibregl-ctrl-bottom-right";
    map().getContainer().appendChild(el);
    return el;
  };

  it("sits above the sheet, following its height, so it's never behind it", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    const el = await corner();
    rerender(<MapLibreQuestMap {...props({ bottomInset: 312 })} />);
    expect(el.style.bottom).toBe("312px");
    expect(el.inert).toBe(false);
  });

  it("beside the open sheet on a wide screen, fits the strip of map right of the card", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    const el = await corner();
    Object.defineProperty(map().getContainer(), "clientWidth", { configurable: true, value: 1280 });
    // A 768 px card centred: its left edge at 256, so rightInset = 1280 - 256 + 24.
    rerender(<MapLibreQuestMap {...props({ bottomInset: 0, rightInset: 1048 })} />);
    expect(el.style.bottom).toBe("0px");
    expect(el.style.maxWidth).toBe("256px");
    rerender(<MapLibreQuestMap {...props({ bottomInset: 200, rightInset: 0 })} />);
    expect(el.style.maxWidth).toBe("");
  });

  it("leaves the Tab order while the open sheet covers it", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    const el = await corner();
    rerender(<MapLibreQuestMap {...props({ bottomCovered: true })} />);
    expect(el.inert).toBe(true);
    rerender(<MapLibreQuestMap {...props({ bottomCovered: false })} />);
    expect(el.inert).toBe(false);
  });
});

describe("name labels", () => {
  const label = (name: string) =>
    [...document.querySelectorAll<HTMLElement>(".pin-name")].find((el) => el.textContent === name)!;

  it("puts a paper label with the place's name beside every pin, hidden from screen readers (the pin is named)", async () => {
    render(<MapLibreQuestMap {...props()} />);
    const pin = await screen.findByRole("button", { name: "Bar Dos" });
    const l = label("Bar Dos");
    // Next to the pin inside its marker, so CSS shows it for a selected, focused or hovered pin.
    expect(pin.nextElementSibling).toBe(l);
    expect(l.getAttribute("aria-hidden")).toBe("true");
    expect(label("Cafe Uno").previousElementSibling).toBe(screen.getByRole("button", { name: "Cafe Uno" }));
  });

  it("marks the selected pin, which the label's CSS keys on", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await screen.findByRole("button", { name: "Bar Dos" });
    await waitFor(() => expect(label("Cafe Uno").previousElementSibling!.getAttribute("data-selected")).toBe("true"));
    rerender(<MapLibreQuestMap {...props({ selectedId: "p2" })} />);
    expect(label("Bar Dos").previousElementSibling!.getAttribute("data-selected")).toBe("true");
    expect(label("Cafe Uno").previousElementSibling!.getAttribute("data-selected")).toBe("false");
  });
});

describe("fly-to a lead", () => {
  const firstFlight = async () => {
    await toggleButton();
    await waitFor(() => expect(map().flyTo).toHaveBeenCalled());
  };
  // Midtown: you by Bryant Park, the quest at Birdland, leads a few blocks off.
  const you = { lat: 40.7549, lng: -73.984 };
  const birdland = { lat: 40.7596, lng: -73.9897 };
  const keens = { lat: 40.7506, lng: -73.9881 };
  const nextDoor = { lat: 40.7598, lng: -73.9895 };
  const harlem = { lat: 40.8116, lng: -73.9465 };
  const phone = { w: 390, h: 844 };
  const desk = { w: 1280, h: 800 };
  const pad = (size: { h: number }) => sheetPadding(160, size.h);

  // Where a point lands relative to the padded part's middle, in px, for a flat map at
  // this camera: what the flight puts on screen.
  const offset = (p: { lat: number; lng: number }, cam: { center: [number, number]; zoom: number }, bearing: number) => {
    const m = (q: { lat: number; lng: number }) => {
      const phi = (q.lat * Math.PI) / 180;
      return { x: (q.lng + 180) / 360, y: (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2 };
    };
    const a = m(p);
    const c = m({ lng: cam.center[0], lat: cam.center[1] });
    const k = 512 * 2 ** cam.zoom;
    const [dx, dy] = [(a.x - c.x) * k, (a.y - c.y) * k];
    const r = (bearing * Math.PI) / 180;
    return { x: dx * Math.cos(r) + dy * Math.sin(r), y: -dx * Math.sin(r) + dy * Math.cos(r) };
  };
  const inside = (o: { x: number; y: number }, size: { w: number; h: number }, padding: ReturnType<typeof sheetPadding>) =>
    // (A phone lets pins 32 px into the side padding; half a pixel for rounding.)
    Math.abs(o.x) <= (size.w - padding.left - padding.right) / 2 + 32.5 && Math.abs(o.y) <= (size.h - padding.top - padding.bottom) / 2 + 0.5;

  it("frames the lead with the quest and you, on a phone and a wide screen", () => {
    for (const size of [phone, desk]) {
      const cam = leadCamera(keens, [[birdland, you], [birdland]], size, pad(size), 29);
      expect(cam.zoom).toBeGreaterThanOrEqual(14.8); // still street scale
      for (const p of [keens, birdland, you]) expect(inside(offset(p, cam, 29), size, pad(size))).toBe(true);
    }
  });

  it("gets no closer than a single pin's usual zoom when they're next door", () => {
    expect(leadCamera(nextDoor, [[birdland, you], [birdland]], desk, pad(desk), 29).zoom).toBeLessThanOrEqual(16.6);
    expect(leadCamera(birdland, [[birdland]], desk, pad(desk), 29).zoom).toBe(16.6);
  });

  it("drops you from the frame before the quest when all three don't fit", () => {
    const far = { lat: 40.765, lng: -73.9858 }; // up the avenue from the quest, away from you
    const cam = leadCamera(far, [[birdland, harlem], [birdland]], phone, pad(phone), 29);
    expect(cam.zoom).toBeGreaterThanOrEqual(14.8);
    expect(inside(offset(birdland, cam, 29), phone, pad(phone))).toBe(true);
    expect(inside(offset(harlem, cam, 29), phone, pad(phone))).toBe(false);
  });

  it("too far for street scale, keeps the lead well inside, leaning toward the quest", () => {
    const cam = leadCamera(harlem, [[birdland, you], [birdland]], phone, pad(phone), 29);
    expect(cam.zoom).toBe(14.8);
    const lead = offset(harlem, cam, 29);
    expect(inside(lead, phone, pad(phone))).toBe(true);
    expect(cam.center).not.toEqual([harlem.lng, harlem.lat]);
    // The middle sits between the lead and the quest.
    expect(cam.center[1]).toBeLessThan(harlem.lat);
    expect(cam.center[1]).toBeGreaterThan(birdland.lat);
  });

  it("flies to that frame, at the view's tilt and the home bearing, leaving room for the sheet", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await firstFlight();
    const el = map().getContainer();
    Object.defineProperty(el, "clientHeight", { configurable: true, value: 844 });
    Object.defineProperty(el, "clientWidth", { configurable: true, value: 390 });
    rerender(<MapLibreQuestMap {...props({ selectedId: "p2" })} />);
    const padding = sheetPadding(280, 844);
    const me = props().me;
    const lead = { lat: 40.731, lng: -73.997 };
    expect(map().flyTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...leadCamera(lead, [[lead, me], [lead]], phone, padding, 29), padding, pitch: 50, bearing: 29 }),
    );
  });

  it("flies straight to a lead when there is no quest", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props({ quest: null, selectedId: null })} />);
    await toggleButton();
    rerender(<MapLibreQuestMap {...props({ quest: null, selectedId: "p2" })} />);
    expect(map().flyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [-73.997, 40.731], zoom: 16.6 }));
  });
});

describe("buildings per view", () => {
  const visibility = (id: string) =>
    map()
      .setLayoutProperty.mock.calls.filter((c) => c[0] === id)
      .at(-1)?.[2];

  it("shows extruded buildings in 3D and flat footprints in 2D, both ways", async () => {
    render(<MapLibreQuestMap {...props()} />);
    const button = await toggleButton();
    fireEvent.click(button); // to 2D
    expect(visibility("buildings-3d")).toBe("none");
    expect(visibility("buildings-2d")).toBe("visible");
    fireEvent.click(button); // back to 3D
    expect(visibility("buildings-3d")).toBe("visible");
    expect(visibility("buildings-2d")).toBe("none");
  });

  it("waits for the style to load before swapping them", async () => {
    render(<MapLibreQuestMap {...props()} />);
    const button = await toggleButton();
    map().layers.clear();
    map().setLayoutProperty.mockClear();
    fireEvent.click(button); // to 2D before the style is in
    expect(map().setLayoutProperty).not.toHaveBeenCalled();
    map().layers = new Set(["buildings-3d", "buildings-2d"]);
    act(() => map().fireOnce("load"));
    expect(visibility("buildings-3d")).toBe("none");
    expect(visibility("buildings-2d")).toBe("visible");
  });
});

describe("2D/3D toggle", () => {
  it("replaces MapLibre's compass", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    expect(map().addControl).not.toHaveBeenCalled();
  });

  it("works both ways, goes back to the home bearing, and names the action it will take", async () => {
    render(<MapLibreQuestMap {...props()} />);
    const button = await toggleButton();
    expect(button.getAttribute("aria-label")).toBe("Switch to flat 2D view");
    expect(button.textContent).toBe("2D");

    fireEvent.click(button);
    expect(map().easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: 0, bearing: 29 })); // flat, grid straight
    expect(map().dragRotate.disable).toHaveBeenCalled();
    expect(map().touchPitch.disable).toHaveBeenCalled();
    expect(map().touchZoomRotate.disableRotation).toHaveBeenCalled();
    expect(button.getAttribute("aria-label")).toBe("Switch to 3D view");
    expect(button.textContent).toBe("3D");

    fireEvent.click(button);
    expect(map().easeTo).toHaveBeenLastCalledWith(expect.objectContaining(viewCamera("3d", 29)));
    expect(viewCamera("3d", 29)).toEqual({ pitch: 50, bearing: 29 });
    expect(map().dragRotate.enable).toHaveBeenCalled();
    expect(map().touchPitch.enable).toHaveBeenCalled();
    expect(button.getAttribute("aria-label")).toBe("Switch to flat 2D view");
  });

  it("goes in the page's top bar when given a place there, so it can wrap below the pill", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<MapLibreQuestMap {...props({ controlsHost: host })} />);
    const button = await toggleButton();
    expect(host.contains(button)).toBe(true);
    expect(button.parentElement!.className.split(" ")).not.toContain("absolute"); // the bar lays it out
    host.remove();
  });

  it("sits top right on its own without one", async () => {
    render(<MapLibreQuestMap {...props()} />);
    expect((await toggleButton()).parentElement!.className.split(" ")).toEqual(
      expect.arrayContaining(["absolute", "right-3", "top-3"]),
    );
  });

  it("keeps the chosen view when flying to another pin", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    fireEvent.click(await toggleButton());
    map().flyTo.mockClear();

    rerender(<MapLibreQuestMap {...props({ selectedId: "p2" })} />);
    expect(map().flyTo).toHaveBeenCalledTimes(1);
    expect(map().flyTo).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: 0, bearing: 29 }));
  });
});

describe("home bearing", () => {
  it("opens and flies facing Manhattan north in NYC, so the grid reads straight", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    expect(map().opts).toMatchObject({ bearing: 29, pitch: 55 });
    expect(map().flyTo).toHaveBeenLastCalledWith(expect.objectContaining({ bearing: 29, pitch: 50 }));
  });

  it("opens north-up outside every region", async () => {
    const boston = { lat: 42.3601, lng: -71.0589, accuracyM: 40 };
    render(<MapLibreQuestMap {...props({ me: boston, quest: null, deck: [], selectedId: null })} />);
    await toggleButton();
    expect(map().opts).toMatchObject({ bearing: 0 });
  });
});

describe("with nothing to frame", () => {
  const WSQ = { lat: 40.7308, lng: -73.9973 };
  const MIDTOWN = { lat: 40.7549, lng: -73.984 };
  const nothing = { quest: null, deck: [], selectedId: null };

  it("moves the camera to the location in use when it changes (the demo's Midtown), once", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props({ me: WSQ, ...nothing })} />);
    await toggleButton();
    expect(map().opts).toMatchObject({ center: [WSQ.lng, WSQ.lat] });
    expect(map().jumpTo).not.toHaveBeenCalled();

    rerender(<MapLibreQuestMap {...props({ me: MIDTOWN, ...nothing })} />);
    expect(map().jumpTo).toHaveBeenCalledTimes(1);
    expect(map().jumpTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ center: [MIDTOWN.lng, MIDTOWN.lat], bearing: 29, pitch: 50 }),
    );

    // The same empty answer again (a survey poll): a map panned by hand stays put.
    rerender(<MapLibreQuestMap {...props({ me: MIDTOWN, ...nothing, deck: [] })} />);
    expect(map().jumpTo).toHaveBeenCalledTimes(1);
  });

  it("leaves a quest's framing to the fly-to", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props({ me: WSQ })} />);
    await toggleButton();
    rerender(<MapLibreQuestMap {...props({ me: MIDTOWN })} />);
    expect(map().jumpTo).not.toHaveBeenCalled();
  });
});

describe("sheet height changes", () => {
  // The map gets ready after an async import, outside act(), so the toggle can be on
  // screen before React has run the first fly-to. Wait for it before clearing spies.
  const firstFlight = async () => {
    await toggleButton();
    await waitFor(() => expect(map().flyTo).toHaveBeenCalled());
  };
  // jsdom has no layout: give the map container a phone-sized box.
  const sized = () => {
    const el = map().getContainer();
    Object.defineProperty(el, "clientHeight", { configurable: true, value: 800 });
    Object.defineProperty(el, "clientWidth", { configurable: true, value: 400 });
  };

  it("doesn't replay the fly-to (which reset zoom and tilt) when only the sheet's height changes", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await firstFlight();
    sized();
    map().flyTo.mockClear();

    for (const bottomInset of [300, 340, 260]) rerender(<MapLibreQuestMap {...props({ bottomInset })} />);
    expect(map().flyTo).not.toHaveBeenCalled();
    expect(map().easeTo).not.toHaveBeenCalled(); // the pin (y 300) stays clear of the sheet
  });

  it("pans the pin back into view if the sheet grows over it, keeping zoom, tilt and bearing", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await firstFlight();
    sized();
    map().projected = { x: 200, y: 600 }; // under a 360 px sheet (visible part ends at 800 - 360 = 440)
    map().flyTo.mockClear();

    rerender(<MapLibreQuestMap {...props({ bottomInset: 330 })} />);
    expect(map().flyTo).not.toHaveBeenCalled();
    expect(map().easeTo).toHaveBeenCalledTimes(1);
    const call = map().easeTo.mock.calls[0][0];
    expect(call).toMatchObject({ center: [-73.997, 40.731], padding: sheetPadding(330, 800) });
    expect(call).not.toHaveProperty("zoom");
    expect(call).not.toHaveProperty("pitch");
    expect(call).not.toHaveProperty("bearing");
  });

  it("doesn't cut into a fly-to or a gesture already under way", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await firstFlight();
    sized();
    map().projected = { x: 200, y: 600 };
    map().moving = true;
    rerender(<MapLibreQuestMap {...props({ bottomInset: 330 })} />);
    expect(map().easeTo).not.toHaveBeenCalled();
  });

  it("pans a pin the open wide-screen sheet now covers to its left, keeping zoom, tilt and bearing", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await firstFlight();
    sized();
    Object.defineProperty(map().getContainer(), "clientWidth", { configurable: true, value: 1280 });
    map().flyTo.mockClear();
    map().projected = { x: 640, y: 400 }; // behind a card spanning x 352..928
    rerender(<MapLibreQuestMap {...props({ bottomInset: 0, rightInset: 952 })} />);
    expect(map().flyTo).not.toHaveBeenCalled();
    const call = map().easeTo.mock.calls.at(-1)![0];
    expect(call).toMatchObject({ padding: sheetPadding(0, 800, 952) });
    expect(call).not.toHaveProperty("zoom");
  });

  it("uses the latest sheet height on the next fly-to", async () => {
    const { rerender } = render(<MapLibreQuestMap {...props()} />);
    await firstFlight();
    sized();
    rerender(<MapLibreQuestMap {...props({ bottomInset: 200 })} />);
    rerender(<MapLibreQuestMap {...props({ bottomInset: 200, selectedId: "p2" })} />);
    expect(map().flyTo).toHaveBeenLastCalledWith(expect.objectContaining({ padding: sheetPadding(200, 800) }));
  });
});

describe("padding helpers", () => {
  it("leaves room for the sheet, but never more than 45% of the screen", () => {
    expect(sheetPadding(280, 800).bottom).toBe(310);
    expect(sheetPadding(600, 800).bottom).toBe(360);
  });

  it("leaves the right for an open sheet on a wide screen, never less than the usual margin", () => {
    expect(sheetPadding(0, 800, 952)).toEqual({ top: 90, bottom: 30, left: 60, right: 952 });
    expect(sheetPadding(0, 800, 10).right).toBe(60);
  });

  it("tells whether a point is in the visible part", () => {
    const pad = sheetPadding(280, 800); // visible y: 90..490, x: 60..340
    expect(inView({ x: 200, y: 300 }, 400, 800, pad)).toBe(true);
    expect(inView({ x: 200, y: 600 }, 400, 800, pad)).toBe(false);
    expect(inView({ x: 200, y: 50 }, 400, 800, pad)).toBe(false);
    expect(inView({ x: 20, y: 300 }, 400, 800, pad)).toBe(false);
  });
});

describe("compass and tilt", () => {
  const compass = () => screen.queryByRole("button", { name: "Reset view: north up" });

  it("backs the OS red needle with the opaque OS window colour", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    expect(screen.getByTestId("compass-needle").querySelector("path")?.getAttribute("fill")).toBe("var(--larper-os-red)");
    expect(compass()?.classList).toContain("bg-[var(--larper-os-window)]");
  });

  it("caps the tilt, so the map never turns into sky", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    expect(map().opts.maxPitch).toBe(MAX_PITCH);
    expect(MAX_PITCH).toBeLessThanOrEqual(60);
  });

  it("puts the map true north-up at the usual tilt from the compass, in 3D", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    fireEvent.click(compass()!);
    expect(map().easeTo).toHaveBeenLastCalledWith(expect.objectContaining(resetCamera("3d")));
    expect(resetCamera("3d")).toEqual({ bearing: 0, pitch: 50 });
  });

  it("points the needle to real north from the start, not up the screen", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    expect(screen.getByTestId("compass-needle").style.transform).toBe("rotate(-29deg)");
  });

  it("turns the needle against the bearing as the map rotates", async () => {
    render(<MapLibreQuestMap {...props()} />);
    await toggleButton();
    act(() => {
      map().bearing = 35;
      map().fire("rotate");
    });
    expect(screen.getByTestId("compass-needle").style.transform).toBe("rotate(-35deg)");
  });

  it("in 2D: no rotation by gesture, flat for good once the ease lands, and the compass turns it north-up flat", async () => {
    render(<MapLibreQuestMap {...props()} />);
    fireEvent.click(await toggleButton()); // to 2D
    expect(map().dragRotate.disable).toHaveBeenCalled();
    fireEvent.click(compass()!);
    expect(map().easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ bearing: 0, pitch: 0 }));
    expect(map().setMaxPitch).not.toHaveBeenCalledWith(0); // not before the ease lands (it would jump)
    act(() => map().fireOnce("moveend"));
    expect(map().setMaxPitch).toHaveBeenLastCalledWith(0);

    fireEvent.click(screen.getByRole("button", { name: "Switch to 3D view" }));
    expect(map().setMaxPitch).toHaveBeenLastCalledWith(MAX_PITCH);
    expect(compass()).toBeTruthy();
  });

  it("doesn't flatten a 3D view picked again before the 2D ease landed", async () => {
    render(<MapLibreQuestMap {...props()} />);
    fireEvent.click(await toggleButton()); // to 2D, ease under way
    fireEvent.click(screen.getByRole("button", { name: "Switch to 3D view" }));
    act(() => map().fireOnce("moveend")); // the 2D ease's end arrives late
    expect(map().setMaxPitch).not.toHaveBeenCalledWith(0);
  });
});

describe("a look's own options", () => {
  it("can open flat: no tilt, and no gesture that tilts or turns it", async () => {
    render(<MapLibreQuestMap {...props()} startView="2d" />);
    const toggle = await toggleButton();
    const map = fake.maps.at(-1)!;
    expect(map.opts).toMatchObject({ pitch: 0, maxPitch: 0 });
    expect(map.dragRotate.disable).toHaveBeenCalled();
    expect(map.touchPitch.disable).toHaveBeenCalled();
    fireEvent.click(toggle);
    expect(map.setMaxPitch).toHaveBeenCalledWith(MAX_PITCH);
    expect(map.dragRotate.enable).toHaveBeenCalled();
  });

  it("can draw its own pins, which still select their place", async () => {
    const onSelect = vi.fn();
    const drawPin = (p: { name: string }, lead: number | null) => ({ className: "mine", content: String(lead ?? "*"), label: `${lead ?? "*"} ${p.name}` });
    render(<MapLibreQuestMap {...props({ onSelect })} drawPin={drawPin} />);
    fireEvent.click(await screen.findByRole("button", { name: "1 Bar Dos" }));
    expect(onSelect).toHaveBeenCalledWith("p2");
    expect(screen.getByRole("button", { name: "* Cafe Uno" }).className).toContain("mine");
  });

  it("can pick which layers a view shows, and change its mind", async () => {
    const show = (id: string) => () => ({ "buildings-3d": "none", [id]: "visible" }) as const;
    const [drawn, plain] = [show("buildings-2d"), show("buildings-3d")];
    const { rerender } = render(<MapLibreQuestMap {...props()} viewLayers={drawn} />);
    await waitFor(() => expect(fake.maps.at(-1)?.setLayoutProperty).toHaveBeenCalledWith("buildings-2d", "visibility", "visible"));
    rerender(<MapLibreQuestMap {...props()} viewLayers={plain} />);
    expect(fake.maps.at(-1)!.setLayoutProperty).toHaveBeenLastCalledWith("buildings-3d", "visibility", "visible");
    expect(fake.maps).toHaveLength(1);
  });

  it("hands over the map, and takes it back when it goes", async () => {
    const onMap = vi.fn();
    const { unmount } = render(<MapLibreQuestMap {...props()} onMap={onMap} />);
    await waitFor(() => expect(onMap).toHaveBeenLastCalledWith(fake.maps.at(-1)));
    unmount();
    expect(onMap).toHaveBeenLastCalledWith(null);
  });

  it("changes a layer's picture along with its palette, and only then", async () => {
    const palette = (mode: "day" | "night", fish: string) => ({
      mode, style: { version: 8, sources: {}, layers: [
        { id: "fish", type: "symbol", source: "s", layout: { "icon-image": fish } },
        { id: "trees", type: "symbol", source: "s", layout: { "icon-image": "tree" } },
      ] } as StyleSpecification,
    });
    const { rerender } = render(<MapLibreQuestMap {...props()} palette={palette("day", "fish-day")} />);
    await toggleButton();
    rerender(<MapLibreQuestMap {...props()} palette={palette("night", "fish-night")} />);
    act(() => map().fireOnce("style.load"));
    await waitFor(() => expect(map().setLayoutProperty).toHaveBeenCalledWith("fish", "icon-image", "fish-night"));
    expect(map().setLayoutProperty).not.toHaveBeenCalledWith("trees", "icon-image", expect.anything());
  });
});
