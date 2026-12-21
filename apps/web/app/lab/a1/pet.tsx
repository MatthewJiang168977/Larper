"use client";
import { createContext, useContext, useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Mascot, type Mood } from "./mascot";

// The roaming pet. It lives inside one 390 x 844 screen and has a small life of its own:
// it walks around leaving footprints, looks about, naps, does the occasional lap, and goes to
// the screen edge to drag something back in (a meme or a note, all drawn from the blob
// itself). You can pick it up by the scruff (it dangles on a pendulum and kicks its feet),
// throw it, and boop it. Boop it five times and it has one of four meltdowns. Double-click
// it and it goes and gets you something.
//
// Everything that moves every frame (position, swing) is written straight to the DOM from a
// requestAnimationFrame loop; React state only holds what changes the drawing.

export type PetMode = "stays" | "roams" | "gremlin";
/** `live`: it may wander (off in shot mode and with motion off). `interactive`: it reacts to you
 * (off only in shot mode). Reduced motion keeps it at home but you can still boop it. */
export const PetWorld = createContext<{ mode: PetMode; live: boolean; interactive: boolean }>({ mode: "stays", live: false, interactive: false });

const W = 390;
const H = 844;
const TOP = 54; // under the header bar
const FLOOR = H - 92; // above the dock
const G = 2600; // px/s², for falling and for the pendulum
const CANCEL = Symbol("cancel");

type Act = "home" | "idle" | "walk" | "run" | "held" | "fall" | "nap";
type Fx = "boop" | "annoyed" | "tantrum" | "ko" | "getup" | "cry" | "dizzy" | "land" | "peek" | null;
type Kind = "cool" | "fine" | "expect" | "brain" | "note";
type Item = { id: number; kind: Kind; x: number; y: number; tilt: number; note: string };
type View = { act: Act; mood: Mood; facing: 1 | -1; fx: Fx; carrying: Kind | null; line: string | null; sr: string; side: "l" | "r"; room: number; atHome: boolean; n: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const NOTES = [
  "touch grass. or concrete. either counts.",
  "i'd go myself. i'm a drawing.",
  "found a door. didn't open it. your turn.",
  "the best door is the one nobody uses.",
  "i ate the receipt. sorry.",
] as const;
const KINDS: readonly Kind[] = ["cool", "fine", "expect", "brain", "note", "note"];
const TITLES: Record<Kind, string> = {
  cool: "deal-with-it.png",
  fine: "this-is-fine.png",
  expect: "expectations.png",
  brain: "big-brain.png",
  note: "blob-note.txt",
};
const DROP_LINES = ["here.", "for you.", "found this."] as const;
// cry makes you the villain, so it's the rarest meltdown and it ends with a recovery
const DISTRESS_WEIGHT = { tantrum: 3, flee: 3, ko: 3, cry: 1 } as const;
const HINT = "press to boop it. press f or double-click to send it fetching. drag it to pick it up.";
// the first pet you point at (or tab to) says how to play, once per page
let hinted = false;
const seenHint = () => {
  try {
    return hinted || sessionStorage.getItem("a1-hinted") === "1";
  } catch {
    return hinted;
  }
};
const markHint = () => {
  hinted = true;
  try {
    sessionStorage.setItem("a1-hinted", "1");
  } catch {
    // private mode: once per page is fine
  }
};
const DISTRESS = ["tantrum", "flee", "ko", "cry"] as const;
const ITEM_W = 150;
const ITEM_H = 165; // tallest thing it brings back, with its caption
const TILT_PAD = 12; // room for the ±6° tilt

type Props = {
  size: number;
  /** Where it lives. Off-screen (x < -size or x > 390) makes it a visitor that walks in. */
  home: { x: number; y: number };
  /** What it does at home. */
  pose: Mood;
  /** "nap": asleep at home until something wakes it. */
  rest?: "pose" | "nap";
  /** Its line at home, in a peach bubble. */
  say?: string;
  label: string;
  /** On a decision screen: never fetches on its own, and holds still while you're at the buttons. */
  calm?: boolean;
};

export function Pet({ size, home, pose, rest = "pose", say, label, calm = false }: Props) {
  const world = useContext(PetWorld);
  const w = size;
  const h = Math.round(size * 0.94);
  const restMood: Mood = rest === "nap" ? "closed" : pose;
  const root = useRef<HTMLDivElement>(null);
  const swing = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const printsRef = useRef<HTMLDivElement>(null);
  const bubRef = useRef<HTMLParagraphElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const api = useRef<null | { down: (e: ReactPointerEvent) => void; move: (e: ReactPointerEvent) => void; up: () => void; boop: () => void; fetch: () => void; hint: (how: "mouse" | "key" | "touch") => void; place: (x: number, y: number) => { x: number; y: number } | null }>(null);
  const [v, setV] = useState<View>({ act: rest === "nap" ? "nap" : "home", mood: restMood, facing: 1, fx: null, carrying: null, line: null, sr: "", side: "r", room: 252, atHome: true, n: 0 });
  const [items, setItems] = useState<Item[]>([]);
  const modeRef = useRef(world.mode);
  const itemsRef = useRef(items);
  useEffect(() => {
    modeRef.current = world.mode;
    itemsRef.current = items;
  });

  useEffect(() => {
    const el = root.current;
    const sw = swing.current;
    const sh = shadow.current;
    const prints = printsRef.current;
    const phone = el?.closest<HTMLElement>(".lab-phone");
    if (!el || !sw || !sh || !prints || !phone) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const live = world.live && !reduce;
    const hands = world.interactive;
    const offHome = home.x < -w * 0.5 || home.x > W - w * 0.5;

    // physics and bookkeeping, outside React
    const P = {
      x: home.x, y: home.y, vx: 0, vy: 0, slide: 0,
      th: 0, om: 0, maxTh: 0, fling: 0, landY: 0,
      mode: "ground" as "ground" | "held" | "fall",
      ptr: { x: 0, y: 0 }, ptrT: 0, pv: { x: 0, y: 0 }, pvPrev: 0,
      facing: 1 as 1 | -1, atHome: true, awake: 0, busy: false, act: (rest === "nap" ? "nap" : "home") as Act,
      clicks: [] as number[], lastDistress: "", lastKind: "" as Kind | "", n: 0,
      down: null as null | { x: number; y: number; grabbed: boolean }, suppressClick: false,
      carrying: null as Kind | null, focused: false, ptrType: "mouse", press: 0, calmUntil: 0, fit: "", fitEl: null as HTMLElement | null,
    };
    let gen = 0;
    const pending = new Set<() => void>();
    let target: null | { x: number; y: number; speed: number; t0: number; done: () => void } = null;
    let raf = 0;
    let last = performance.now();
    let walked = 0;
    let foot = 1;
    let ids = 0;

    // What a pet and its deliveries keep off: every control you can tap or type in, the dock,
    // the reactions and the reasons on a decision. Phone coordinates, with a 6px margin.
    type Box = { x0: number; y0: number; x1: number; y1: number };
    const zones = (): Box[] => {
      const pr = phone.getBoundingClientRect();
      return [...phone.querySelectorAll(".a1-actions, .a1-why, .a1-react, .a1-note, .a1-dock, .a1-about, .a1-toast, button, input, textarea, select, a[href]")]
        .filter((e) => !e.closest(".a1-pw, .a1-thing"))
        .map((e) => {
          const q = e.getBoundingClientRect();
          return { x0: q.left - pr.left - 6, y0: q.top - pr.top - 6, x1: q.right - pr.left + 6, y1: q.bottom - pr.top + 6 };
        })
        .filter((k) => k.x1 - k.x0 > 12 && k.y1 - k.y0 > 12); // hidden controls measure zero
    };
    const hits = (k: Box, x: number, y: number, ww: number, hh: number) => !(x + ww <= k.x0 || x >= k.x1 || y + hh <= k.y0 || y >= k.y1);
    const clearOf = (x: number, y: number, ww: number, hh: number, zs = zones()) => zs.every((k) => !hits(k, x, y, ww, hh));
    type Pt = { x: number; y: number };
    // what deliveries try not to cover after the controls: windows, the chat, headers, other deliveries
    const content = (): Box[] => {
      const pr = phone.getBoundingClientRect();
      return [...phone.querySelectorAll(".a1-win, .a1-dw, .a1-file, .a1-chat .a1-bub, .a1-top, .a1-thing-placed")].map((e) => {
        const q = e.getBoundingClientRect();
        return { x0: q.left - pr.left, y0: q.top - pr.top, x1: q.right - pr.left, y1: q.bottom - pr.top };
      });
    };
    const overlap = (ks: Box[], x: number, y: number, ww: number, hh: number) =>
      ks.reduce((a, k) => a + Math.max(0, Math.min(x + ww, k.x1) - Math.max(x, k.x0)) * Math.max(0, Math.min(y + hh, k.y1) - Math.max(y, k.y0)), 0);
    /** Places a delivery could go: clear of every control, least covered content first. */
    const itemSpots = (zs: Box[]) => {
      const soft = content();
      const out: (Pt & { score: number; cover: number })[] = [];
      for (let y = TOP; y <= FLOOR - ITEM_H; y += 24)
        for (let x = 4; x <= W - ITEM_W - 4; x += 24)
          if (clearOf(x - TILT_PAD, y - TILT_PAD, ITEM_W + TILT_PAD * 2, ITEM_H + TILT_PAD * 2, zs))
            out.push({ x, y, cover: overlap(soft, x, y, ITEM_W, ITEM_H) / (ITEM_W * ITEM_H), score: 0 });
      for (const o of out) o.score = o.cover * ITEM_W * ITEM_H + rand(0, 900);
      return out.sort((a, b) => a.score - b.score);
    };
    /** Points to walk through to reach (x, y) without crossing a control, or null if there's no way. */
    const route = (x: number, y: number, zs = zones()): Pt[] | null => {
      // a pet that starts or ends on something (it was dropped there) may still walk off it
      const free = zs.filter((k) => !hits(k, P.x, P.y, w, h) && !hits(k, x, y, w, h));
      const line = (ax: number, ay: number, bx: number, by: number) => {
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 10));
        for (let i = 0; i <= n; i++) if (!clearOf(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, w, h, free)) return false;
        return true;
      };
      if (line(P.x, P.y, x, y)) return [{ x, y }];
      const b = bounds();
      const via: Pt[] = [];
      for (const k of free) for (const vx of [k.x0 - w - 2, k.x1 + 2]) for (const vy of [k.y0 - h - 2, k.y1 + 2]) via.push({ x: clamp(vx, b.x0, b.x1), y: clamp(vy, b.y0, b.y1) });
      for (let i = 0; i < 24; i++) via.push({ x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) });
      let best: Pt | null = null;
      let cost = Infinity;
      for (const v of via) {
        const c = Math.hypot(v.x - P.x, v.y - P.y) + Math.hypot(x - v.x, y - v.y);
        if (c < cost && clearOf(v.x, v.y, w, h, free) && line(P.x, P.y, v.x, v.y) && line(v.x, v.y, x, y)) {
          best = v;
          cost = c;
        }
      }
      return best && [best, { x, y }];
    };
    // keeps the speech bubble inside the phone, whichever side it opens on
    const fitBubble = () => {
      const bub = bubRef.current;
      if (!bub) return;
      const key = `${Math.round(P.x)},${Math.round(P.y)},${bub.className},${bub.textContent}`;
      if (key === P.fit && bub === P.fitEl) return;
      P.fit = key;
      P.fitEl = bub;
      const pr = phone.getBoundingClientRect();
      const q = bub.getBoundingClientRect();
      const [ox, oy] = (bub.dataset.off ?? "0,0").split(",").map(Number);
      const nx = q.left - ox - pr.left;
      const ny = q.top - oy - pr.top;
      const dx = Math.max(6 - nx, Math.min(0, W - 6 - (nx + q.width)));
      const dy = Math.max(TOP - 4 - ny, Math.min(0, H - 6 - (ny + q.height)));
      if (dx === ox && dy === oy) return;
      bub.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
      bub.dataset.off = `${dx},${dy}`;
    };

    const view = (p: Partial<View>) => {
      if (p.facing) P.facing = p.facing;
      if (p.act) P.act = p.act;
      if (p.atHome !== undefined) {
        P.atHome = p.atHome;
        phone.toggleAttribute("data-pet-away", !p.atHome);
      }
      if ("carrying" in p) P.carrying = p.carrying ?? null;
      if (p.line) {
        const right = W - (P.x + w) - 8;
        const left = P.x - 8;
        const want = p.side ?? (right >= left ? "r" : "l");
        p.side = (want === "r" ? right : left) >= 110 ? want : want === "r" ? "l" : "r";
        p.room = Math.max(110, Math.min(252, p.side === "r" ? right : left));
        p.sr = p.sr ?? p.line;
      }
      setV((s) => ({ ...s, ...p }));
    };
    const apply = () => {
      el.style.transform = `translate3d(${P.x.toFixed(1)}px, ${P.y.toFixed(1)}px, 0)`;
      sw.style.rotate = `${P.th.toFixed(3)}rad`;
    };
    const interrupt = () => {
      gen++;
      target = null;
      for (const cancel of pending) cancel();
      pending.clear();
    };
    const sleep = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        const t = window.setTimeout(() => {
          pending.delete(cancel);
          resolve();
        }, ms);
        const cancel = () => {
          window.clearTimeout(t);
          reject(CANCEL);
        };
        pending.add(cancel);
      });
    /** Walk (or run) to a point. `face` overrides facing, for walking backwards while dragging something. */
    const go = (x: number, y: number, speed: number, face?: 1 | -1) =>
      new Promise<void>((resolve, reject) => {
        const cancel = () => {
          target = null;
          reject(CANCEL);
        };
        pending.add(cancel);
        const dir = x >= P.x ? 1 : -1;
        view({ facing: face ?? dir, atHome: false });
        el.style.setProperty("--stride", `${clamp(24 / speed, 0.11, 0.4).toFixed(3)}s`);
        target = { x, y, speed, t0: performance.now(), done: () => { pending.delete(cancel); target = null; resolve(); } };
      });
    const follow = async (path: Pt[], speed: number, face?: 1 | -1) => {
      for (const p of path) await go(p.x, p.y, speed, face);
    };
    /** Walks by a clear path. With none on screen it ducks out the nearest edge and comes back in
     * level with where it's going, the way it does when it fetches. Straight there only if boxed in. */
    const walkTo = async (x: number, y: number, speed: number, face?: 1 | -1) => {
      const direct = route(x, y);
      if (direct) return follow(direct, speed, face);
      const sides = (P.x + w / 2 < W / 2 ? [-1, 1] : [1, -1]).map((sd) => (sd < 0 ? -w - 24 : W + 24));
      for (const out of sides) {
        const away = route(out, P.y);
        if (!away) continue;
        await follow(away, speed, face);
        for (const back of [out, ...sides.filter((o) => o !== out)]) {
          P.x = back; // offscreen, so neither move can be seen
          P.y = clamp(y, TOP, FLOOR - h);
          const inward = route(x, y);
          if (inward) return follow(inward, speed, face);
        }
        return follow([{ x, y }], speed, face);
      }
      return follow([{ x, y }], speed, face);
    };
    const swallow = (e: unknown) => {
      if (e !== CANCEL) console.error(e);
    };
    /** Run one sequence; anything already running is cancelled first. Life resumes after. */
    const run = (fn: () => Promise<void>) => {
      if (P.carrying) dropItem(P.carrying);
      interrupt();
      const g = gen;
      fn().then(() => {
        if (g === gen) void life();
      }, swallow);
    };

    const bounds = () => ({ x0: 8, x1: W - w - 8, y0: TOP, y1: FLOOR - h });
    /** A clear spot at least 90px away with a clear way there, as a path; null if there's none. */
    const somewhere = () => {
      const b = bounds();
      const zs = zones();
      for (let i = 0; i < 24; i++) {
        const x = rand(b.x0, b.x1);
        const y = rand(b.y0, b.y1);
        if (Math.hypot(x - P.x, y - P.y) < 90 || !clearOf(x, y, w, h, zs)) continue;
        const path = route(x, y, zs);
        if (path) return path;
      }
      return null;
    };
    const speed = () => (modeRef.current === "gremlin" ? 105 : 70);

    // behaviours
    const goHome = async () => {
      view({ act: "walk", mood: "idle", fx: null, line: null });
      await walkTo(home.x, home.y, speed());
      view({ act: rest === "nap" ? "nap" : "home", mood: restMood, facing: 1, atHome: true });
    };
    const wander = async () => {
      const path = somewhere();
      if (!path) return lookAround(); // boxed in: it stays put
      view({ act: "walk", mood: "idle", line: null, atHome: false });
      await follow(path, speed());
      view({ act: "idle" });
    };
    const lookAround = async () => {
      view({ mood: "look" });
      await sleep(rand(900, 1500));
      view({ facing: P.facing === 1 ? -1 : 1 });
      await sleep(rand(900, 1400));
      view({ facing: P.facing === 1 ? -1 : 1, mood: P.atHome ? restMood : "idle" });
    };
    const nap = async () => {
      view({ act: "nap", mood: "closed" });
      await sleep(rand(4500, 8000));
      view({ act: "idle", mood: "idle" });
    };
    const zoomies = async () => {
      view({ act: "run", mood: "happy", line: null });
      for (let i = 0; i < 3; i++) {
        const path = somewhere();
        if (!path) break;
        await follow(path, 300);
      }
      view({ act: "idle", mood: "idle" });
    };
    /** Puts the thing down beside it, somewhere clear of every control. Null if there's no room. */
    const dropItem = (kind: Kind, at?: Pt): Pt | null => {
      const zs = zones();
      if (at && clearOf(at.x - TILT_PAD, at.y - TILT_PAD, ITEM_W + TILT_PAD * 2, ITEM_H + TILT_PAD * 2, zs)) {
        view({ carrying: null });
        setItems((xs) => [...xs, { id: ++ids, kind, x: at.x, y: at.y, tilt: rand(-6, 6), note: pick(NOTES) }]);
        return at;
      }
      const near = clamp(P.facing < 0 ? P.x - ITEM_W + 22 : P.x + w - 22, 4, W - ITEM_W - 4);
      const far = clamp(P.facing < 0 ? P.x + w - 22 : P.x - ITEM_W + 22, 4, W - ITEM_W - 4);
      const y0 = clamp(P.y + h * 0.15 - 30, TOP, FLOOR - ITEM_H);
      const spots: Pt[] = [];
      for (let i = 0; i < 14; i++) {
        const y = clamp(y0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 36, TOP, FLOOR - ITEM_H);
        spots.push({ x: near, y }, { x: far, y });
      }
      const spot = spots.find((p) => clearOf(p.x - TILT_PAD, p.y - TILT_PAD, ITEM_W + TILT_PAD * 2, ITEM_H + TILT_PAD * 2, zs));
      view({ carrying: null });
      if (!spot) return null;
      setItems((xs) => [...xs, { id: ++ids, kind, x: spot.x, y: spot.y, tilt: rand(-6, 6), note: pick(NOTES) }]);
      return spot;
    };
    /** `eager`: you asked, so it runs. */
    const fetch = async (eager = false) => {
      // on its own it only fetches when there's a spot mostly clear of your stuff; asked, it finds room
      const spots = itemSpots(zones()).filter((p) => eager || p.cover <= 0.4);
      if (!spots.length) return lookAround();
      const max = modeRef.current === "gremlin" ? 4 : 2;
      if (itemsRef.current.length >= max) setItems((xs) => xs.slice(1)); // the oldest one goes
      const side: 1 | -1 = offHome ? (home.x < 0 ? -1 : 1) : P.x + w / 2 < W / 2 ? -1 : 1;
      const offX = side < 0 ? -w - 24 : W + 24;
      if (P.x > -w && P.x < W) {
        view({ act: eager ? "run" : "walk", mood: "idle", line: null });
        await walkTo(offX, clamp(P.y, TOP, FLOOR - h), eager ? 280 : speed() * 1.2);
      }
      P.x = offX;
      await sleep(eager ? rand(400, 700) : rand(700, 1500));
      let kind = pick(KINDS);
      if (kind === P.lastKind) kind = pick(KINDS);
      P.lastKind = kind;
      view({ act: "walk", mood: "idle", carrying: kind });
      // picks where the thing goes first (clear of controls, over as little as it can), then comes
      // back in level with that spot, walking backwards along a clear line, and puts it down there
      const b = bounds();
      const zs = zones();
      let path: Pt[] | null = null;
      let spot: Pt | undefined;
      for (const s0 of spots.slice(0, 14)) {
        const t = { x: side < 0 ? s0.x + ITEM_W - 22 : s0.x - w + 22, y: s0.y + 30 - h * 0.15 };
        if (t.x < b.x0 || t.x > b.x1 || t.y < b.y0 || t.y > b.y1 || !clearOf(t.x, t.y, w, h, zs)) continue;
        P.y = t.y; // still offscreen, so this move can't be seen
        const p = route(t.x, t.y, zs);
        if (p) {
          path = p;
          spot = s0;
          break;
        }
      }
      for (let i = 0; i < 40 && !path; i++) {
        const x = side < 0 ? rand(b.x0 + 60, W / 2) : rand(W / 2 - w, b.x1 - 60);
        const y = rand(b.y0 + 10, b.y1 - 10);
        if (!clearOf(x, y, w, h, zs)) continue;
        P.y = y; // still offscreen, so this move can't be seen
        const p = route(x, y, zs);
        if (p && (p.length === 1 || i > 24)) path = p;
      }
      await follow(path ?? [{ x: home.x, y: home.y }], speed() * (eager ? 1.2 : 0.7), side);
      view({ act: "idle" });
      await sleep(250);
      const placed = dropItem(kind, spot);
      const said = placed ? pick(DROP_LINES) : "no room for it. i ate it.";
      const away: "l" | "r" | undefined = placed ? (placed.x + ITEM_W / 2 > P.x + w / 2 ? "l" : "r") : undefined;
      view({ line: said, side: away, sr: placed ? `${said} it dragged in ${TITLES[kind]}.` : said, mood: placed ? "happy" : "fine" });
      await sleep(1500);
      view({ line: null, mood: "idle" });
      if (offHome && Math.random() < 0.6) await goHome();
    };

    const choose = (): (() => Promise<void>) => {
      const roam = live && modeRef.current !== "stays";
      const still = async () => {};
      if (rest === "nap" && P.atHome && P.act !== "nap" && P.awake <= 0) return async () => view({ act: "nap", mood: "closed", facing: 1 });
      if (!roam) return P.atHome ? still : goHome;
      // holds still while focused, or while you're at the buttons on a decision screen
      if (P.focused || (calm && (performance.now() < P.calmUntil || phone.querySelector(".a1-actions:hover, .a1-actions:focus-within")))) return still;
      if (rest === "nap" && P.awake <= 0) {
        if (!P.atHome) return goHome;
        return P.act === "nap" ? async () => {} : async () => view({ act: "nap", mood: "closed", facing: 1 });
      }
      if (P.awake > 0) P.awake--;
      const gremlin = modeRef.current === "gremlin";
      if (offHome && P.atHome) return Math.random() < (gremlin ? 0.8 : 0.5) ? () => fetch() : async () => {};
      const opts: [number, () => Promise<void>][] = [
        [P.atHome ? 3 : 4, wander],
        [calm ? 0 : gremlin ? 3.2 : 1.3, () => fetch()],
        [1.2, lookAround],
        [P.atHome ? 0 : offHome ? 3 : 2, goHome],
        [gremlin ? 1.1 : 0.35, zoomies],
        [P.atHome ? 2.6 : 0.6, async () => {}],
        [!gremlin && !P.atHome ? 0.5 : 0, nap],
      ];
      let r = Math.random() * opts.reduce((a, [wt]) => a + wt, 0);
      for (const [wt, fn] of opts) if ((r -= wt) < 0) return fn;
      return wander;
    };
    const life = async () => {
      if (!live) return;
      const g = gen;
      try {
        while (g === gen) {
          await sleep(modeRef.current === "gremlin" ? rand(1200, 3200) : rand(2600, 6500));
          await choose()();
        }
      } catch (e) {
        swallow(e);
      }
    };

    // reactions
    const DISTRESS_RUN: Record<(typeof DISTRESS)[number], () => Promise<void>> = {
      tantrum: async () => {
        view({ act: "idle", fx: "tantrum", mood: "angry", line: "enough." });
        await sleep(1700);
        view({ fx: null, line: null, mood: "suspicious" });
        await sleep(700);
        view({ facing: P.facing === 1 ? -1 : 1 }); // turns its back on you
        await sleep(1200);
      },
      flee: async () => {
        const side: 1 | -1 = P.x + w / 2 < W / 2 ? -1 : 1;
        view({ act: "run", mood: "held", fx: null, line: null });
        const out = side < 0 ? -w - 30 : W + 30;
        await walkTo(out, P.y, 360);
        await sleep(1700);
        // peeks back in where both the peek and the spot it walks to are clear
        const zs = zones();
        const peekX = side < 0 ? -w * 0.52 : W - w * 0.48;
        let to: Pt | null = null;
        for (let i = 0; i < 30 && !to; i++) {
          const y = i === 0 ? clamp(P.y, TOP, FLOOR - h) : rand(TOP, FLOOR - h);
          const x = side < 0 ? rand(20, 110) : W - w - rand(20, 110);
          if (!clearOf(peekX, y, w, h, zs) || !clearOf(x, y, w, h, zs)) continue;
          P.x = out;
          P.y = y;
          if (route(x, y, zs)?.length === 1) to = { x, y };
        }
        if (!to) {
          await goHome();
          return;
        }
        P.x = peekX;
        apply();
        view({ act: "idle", mood: "suspicious", facing: side < 0 ? 1 : -1, fx: "peek" });
        await sleep(1700);
        view({ fx: null, act: "walk", mood: "idle" });
        await go(to.x, to.y, speed());
        view({ act: "idle" });
      },
      ko: async () => {
        view({ act: "idle", fx: "ko", mood: "ko", line: null });
        await sleep(2800);
        view({ fx: "getup", mood: "dizzy" });
        await sleep(700);
        view({ fx: null, mood: "idle" });
      },
      cry: async () => {
        view({ act: "idle", fx: "cry", mood: "cry", line: "i was just standing here." });
        await sleep(2400);
        view({ fx: null, line: "…ok. we're fine.", mood: "fine" });
        await sleep(1600);
        view({ line: null });
        await sleep(400);
        view({ fx: null, mood: "idle" });
      },
    };
    const hint = (how: "mouse" | "key" | "touch") => {
      // not mid-fetch: it would have to drop what it's carrying to say it
      if (seenHint() || P.busy || P.mode !== "ground" || P.carrying) return false;
      markHint();
      const line = how === "key" ? "enter boops me. f sends me fetching." : how === "touch" ? "tap to boop. drag me. hold and i fetch." : "boop me, drag me, or double-click and i fetch.";
      run(async () => {
        // sr stays empty: the button's description already says it
        view({ line, sr: "" });
        await sleep(3000);
        view({ line: null });
      });
      return true;
    };
    const boop = () => {
      if (!hands) return;
      if (P.suppressClick) {
        P.suppressClick = false;
        return;
      }
      if (P.busy) return;
      if (P.ptrType !== "mouse" && hint("touch")) return;
      const now = performance.now();
      P.clicks = [...P.clicks.filter((t) => now - t < 2600), now];
      const n = P.clicks.length;
      if (rest === "nap") P.awake = 3;
      P.n++;
      if (n >= 5) {
        P.clicks = [];
        const pool = DISTRESS.filter((k) => k !== P.lastDistress && (live || k !== "flee"));
        let roll = Math.random() * pool.reduce((a, k) => a + DISTRESS_WEIGHT[k], 0);
        const kind = pool.find((k) => (roll -= DISTRESS_WEIGHT[k]) < 0) ?? pool[0];
        P.lastDistress = kind;
        P.busy = true;
        if (P.carrying) dropItem(P.carrying);
        run(async () => {
          try {
            await DISTRESS_RUN[kind]();
          } finally {
            P.busy = false;
          }
        });
        return;
      }
      const wasNapping = P.act === "nap";
      if (P.act === "walk" || P.act === "run") view({ act: "idle" });
      run(async () => {
        if (wasNapping && n === 1) {
          view({ act: "idle", mood: "suspicious", fx: "annoyed", line: "hm?", n: P.n });
          await sleep(1300);
        } else if (n <= 2) {
          view({ fx: "boop", mood: "happy", line: null, n: P.n });
          await sleep(700);
        } else {
          view({ fx: "annoyed", mood: "suspicious", line: n === 3 ? "hey." : "i felt that.", n: P.n });
          await sleep(1300);
        }
        if (P.atHome && rest !== "nap") view({ fx: null, line: null, act: "home", mood: restMood });
        else view({ fx: null, line: null, act: "idle", mood: "idle" });
      });
    };

    // picking it up
    const toPhone = (e: { clientX: number; clientY: number }) => {
      const r = phone.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const scruff = { x: w * 0.52, y: h * 0.14 };
    const grab = () => {
      interrupt();
      P.busy = false;
      if (P.carrying) dropItem(P.carrying);
      P.mode = "held";
      P.th = 0;
      P.om = 0;
      P.maxTh = 0;
      P.pv = { x: 0, y: 0 };
      P.pvPrev = 0;
      P.slide = 0;
      view({ act: "held", mood: "held", fx: null, line: null, atHome: false, carrying: null });
    };
    const release = () => {
      P.mode = "fall";
      P.vx = clamp(P.pv.x * 0.45, -1500, 1500);
      P.vy = clamp(P.pv.y * 0.45, -1500, 900);
      P.fling = Math.hypot(P.pv.x, P.pv.y);
      P.landY = clamp(P.y + 30, TOP, FLOOR - h);
      P.suppressClick = true;
      view({ act: "fall" });
    };
    const landed = () => {
      const wild = P.maxTh > 0.75 || P.fling > 1100;
      if (rest === "nap") P.awake = 3;
      run(async () => {
        view({ act: "idle", fx: "land", mood: wild ? "dizzy" : "suspicious" });
        await sleep(330);
        view({ fx: wild ? "dizzy" : null, line: wild ? "the room is spinning." : P.fling > 600 ? "rude." : pick(["ok.", "i can walk."]) });
        // landed on a button: it gets off straight away, still talking
        const off = !clearOf(P.x, P.y, w, h) ? somewhere() : null;
        if (off) {
          view({ act: "walk" });
          await follow(off, live ? speed() * 1.6 : 400);
          view({ act: "idle" });
        }
        await sleep(wild ? 2000 : 1100);
        view({ fx: null, line: null, mood: "idle" });
      });
    };

    // double-click, f, or a long press: "go get me something". Cancels the boops it took to ask.
    const fetchNow = () => {
      if (P.busy || P.mode !== "ground") return;
      P.clicks = [];
      if (rest === "nap") P.awake = 3;
      run(async () => {
        view({ fx: null, mood: "happy", line: "on it." });
        await sleep(600);
        view({ line: null });
        await fetch(true);
      });
    };

    api.current = {
      down: (e) => {
        if (!hands || e.button !== 0) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // synthetic events in tests have no capturable pointer
        }
        P.suppressClick = false;
        P.ptr = toPhone(e);
        P.ptrT = e.timeStamp;
        P.pv = { x: 0, y: 0 };
        P.down = { x: e.clientX, y: e.clientY, grabbed: false };
        P.ptrType = e.pointerType;
        window.clearTimeout(P.press);
        if (e.pointerType !== "mouse") {
          // touch has no double-click: hold still on it and it goes fetching
          P.press = window.setTimeout(() => {
            if (!P.down || P.down.grabbed) return;
            P.down = null;
            P.suppressClick = true;
            fetchNow();
          }, 550);
        }
      },
      move: (e) => {
        if (!P.down) return;
        const p = toPhone(e);
        const t = e.timeStamp;
        const dt = (t - P.ptrT) / 1000;
        if (P.ptrT && dt > 0.002 && dt < 0.2) {
          // the hand's velocity, from events rather than frames, smoothed
          P.pv = { x: P.pv.x * 0.5 + ((p.x - P.ptr.x) / dt) * 0.5, y: P.pv.y * 0.5 + ((p.y - P.ptr.y) / dt) * 0.5 };
        }
        P.ptrT = t;
        P.ptr = p;
        if (!P.down.grabbed && Math.hypot(e.clientX - P.down.x, e.clientY - P.down.y) > 6) {
          window.clearTimeout(P.press);
          P.down.grabbed = true;
          grab();
        }
      },
      up: () => {
        window.clearTimeout(P.press);
        if (P.down?.grabbed) release();
        P.down = null;
      },
      boop,
      hint: (how) => void hint(how),
      fetch: fetchNow,
      // where a moved item should go: null when it's already clear, else the nearest clear spot
      place: (x, y) => {
        const zs = zones();
        if (clearOf(x - TILT_PAD, y - TILT_PAD, ITEM_W + TILT_PAD * 2, ITEM_H + TILT_PAD * 2, zs)) return null;
        let best: Pt | null = null;
        let bd = Infinity;
        for (const p of itemSpots(zs)) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) [best, bd] = [{ x: p.x, y: p.y }, d];
        }
        return best;
      },
    };

    // eyes follow the pointer anywhere on the screen
    const look = (e: PointerEvent) => {
      const p = toPhone(e);
      const dx = p.x - (P.x + w * 0.53);
      const dy = p.y - (P.y + h * 0.48);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 140) * (w < 60 ? 2.2 : 3.2);
      el.style.setProperty("--ex", `${((dx / d) * k * P.facing).toFixed(2)}px`);
      el.style.setProperty("--ey", `${((dy / d) * k).toFixed(2)}px`);
    };
    const unlook = () => {
      el.style.setProperty("--ex", "0px");
      el.style.setProperty("--ey", "0px");
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (P.mode === "held") {
        // the hand's sideways acceleration drives the pendulum; a still hand slows to zero
        if (performance.now() - P.ptrT > 70) P.pv = { x: P.pv.x * Math.exp(-14 * dt), y: P.pv.y * Math.exp(-14 * dt) };
        const ax = clamp((P.pv.x - P.pvPrev) / dt, -25000, 25000) * 0.3;
        P.pvPrev = P.pv.x;
        if (!reduce) {
          const L = h * 0.62;
          P.om += (-(G / L) * Math.sin(P.th) + (ax / L) * Math.cos(P.th) - 3.2 * P.om) * dt;
          const next = P.th + P.om * dt;
          if (Math.abs(next) > 1.2) {
            P.th = Math.sign(next) * 1.2;
            P.om *= -0.3; // bounces off the limit instead of sticking to it
          } else {
            P.th = next;
          }
          P.maxTh = Math.max(P.maxTh, Math.abs(P.th));
        }
        P.x = P.ptr.x - scruff.x;
        P.y = P.ptr.y - scruff.y;
      } else if (P.mode === "fall") {
        P.vy += G * dt;
        P.x += P.vx * dt;
        P.y += P.vy * dt;
        P.vx *= Math.exp(-1.2 * dt);
        const b = bounds();
        if (P.x < b.x0) { P.x = b.x0; P.vx = Math.abs(P.vx) * 0.5; }
        if (P.x > b.x1) { P.x = b.x1; P.vx = -Math.abs(P.vx) * 0.5; }
        P.om += (-(G / (h * 0.62)) * Math.sin(P.th) - 4 * P.om) * dt;
        P.th += P.om * dt;
        // its shadow stays on the floor it will land on, smaller the higher it is
        const lift = Math.max(0, P.landY - P.y);
        sh.style.translate = `0 ${lift.toFixed(1)}px`;
        sh.style.opacity = String(clamp(1 - lift / 240, 0.2, 1));
        sh.style.scale = String(clamp(1 - lift / 400, 0.45, 1));
        if (P.y >= P.landY && P.vy > 0) {
          P.y = P.landY;
          if (P.vy > 800) {
            P.vy = -P.vy * 0.32; // one small bounce
          } else {
            P.mode = "ground";
            sh.style.translate = sh.style.opacity = sh.style.scale = "";
            P.slide = P.vx;
            P.vx = P.vy = 0;
            landed();
          }
        }
      } else {
        P.th *= Math.exp(-14 * dt);
        if (Math.abs(P.slide) > 4 && !target) {
          const b = bounds();
          P.x = clamp(P.x + P.slide * dt, b.x0, b.x1);
          P.slide *= Math.exp(-5 * dt);
        }
        if (target) {
          const dx = target.x - P.x;
          const dy = target.y - P.y;
          const d = Math.hypot(dx, dy);
          // eases in over ~0.2 s and out over the last ~25 px
          const ease = Math.min(1, (now - target.t0) / 200 + 0.2, d / 28 + 0.25);
          const step = target.speed * dt * ease;
          if (d <= step) {
            P.x = target.x;
            P.y = target.y;
            target.done();
          } else {
            P.x += (dx / d) * step;
            P.y += (dy / d) * step;
            walked += step;
            if (walked > 15 && P.x > -w * 0.3 && P.x < W - w * 0.7) {
              walked = 0;
              foot = -foot;
              const dot = document.createElement("i");
              dot.style.left = `${(P.x + w * 0.5 + foot * w * 0.13).toFixed(1)}px`;
              dot.style.top = `${(P.y + h - 5).toFixed(1)}px`;
              prints.append(dot);
              if (prints.childElementCount > 24) prints.firstElementChild?.remove();
              window.setTimeout(() => dot.remove(), 3400);
            }
          }
        }
      }
      apply();
      fitBubble();
      raf = requestAnimationFrame(frame);
    };

    apply();
    fitBubble();
    if (!hands) {
      api.current = null;
      return;
    }
    const touched = (e: PointerEvent) => {
      if (calm && !el.contains(e.target as Node)) P.calmUntil = performance.now() + 2500;
    };
    phone.addEventListener("pointerdown", touched);
    const focusIn = (e: FocusEvent) => {
      // a click focuses the button too; only keyboard focus should hold it still
      P.focused = (e.target as Element).matches(":focus-visible");
      if (!P.focused) return;
      if (!offHome && !P.busy && P.mode === "ground" && (P.x < -w * 0.4 || P.x > W - w * 0.6)) run(goHome);
    };
    const focusOut = () => (P.focused = false);
    el.addEventListener("focusin", focusIn);
    el.addEventListener("focusout", focusOut);
    if (live) {
      phone.addEventListener("pointermove", look);
      phone.addEventListener("pointerleave", unlook);
    }
    raf = requestAnimationFrame(frame);
    void life();
    return () => {
      interrupt();
      cancelAnimationFrame(raf);
      window.clearTimeout(P.press);
      el.removeEventListener("focusin", focusIn);
      el.removeEventListener("focusout", focusOut);
      phone.removeEventListener("pointerdown", touched);
      phone.removeAttribute("data-pet-away");
      phone.removeEventListener("pointermove", look);
      phone.removeEventListener("pointerleave", unlook);
      api.current = null;
    };
    // home, pose and size are fixed per screen; a change of `live` restarts the pet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.live, world.interactive]);

  const bubble = v.line ?? (say && v.atHome && v.act === "home" && !v.fx ? say : null);
  const carrySide = v.facing < 0 ? { right: w - 18 } : { left: w - 18 };

  return (
    <>
      <div ref={printsRef} className="a1-prints" aria-hidden />
      {items.map((it) => (
        <Thing
          key={it.id}
          item={it}
          onMove={(x, y) => setItems((xs) => xs.map((o) => (o.id === it.id ? { ...o, x, y } : o)))}
          onSettle={() =>
            setItems((xs) =>
              xs.map((o) => {
                if (o.id !== it.id) return o;
                const p = api.current?.place(o.x, o.y);
                return p ? { ...o, ...p } : o;
              }),
            )
          }
          onClose={() => {
            // keyboard users land back on the pet, not on the page
            const hadFocus = document.activeElement?.closest(".a1-thing") != null;
            setItems((xs) => xs.filter((o) => o.id !== it.id));
            if (hadFocus) hitRef.current?.focus();
          }}
        />
      ))}
      <div
        ref={root}
        className={`a1-pw act-${v.act}${v.fx ? ` fx-${v.fx}` : ""}${v.facing < 0 ? " is-left" : ""}`}
        style={{ width: w, height: h, transform: `translate3d(${home.x}px, ${home.y}px, 0)` }}
      >
        <span ref={shadow} className="a1-pw-shadow" aria-hidden />
        {v.carrying && (
          <div className={`a1-pw-carry ${v.facing < 0 ? "is-l" : "is-r"}`} style={carrySide} aria-hidden>
            <ThingWin kind={v.carrying} note="" />
          </div>
        )}
        <button
          ref={hitRef}
          type="button"
          className="a1-pw-hit"
          aria-label={label}
          aria-describedby={hintId}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") api.current?.hint("mouse");
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) api.current?.hint("key");
          }}
          onPointerDown={(e) => api.current?.down(e)}
          onPointerMove={(e) => api.current?.move(e)}
          onPointerUp={() => api.current?.up()}
          onPointerCancel={() => api.current?.up()}
          onLostPointerCapture={() => api.current?.up()}
          onClick={() => api.current?.boop()}
          onDoubleClick={() => api.current?.fetch()}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "f" || e.key === "F") api.current?.fetch();
          }}
        >
          <div ref={swing} className="a1-pw-swing">
            <div className="a1-pw-pose">
              <div className="a1-pw-flip">
                <Mascot mood={v.mood} size={size} label={null} />
              </div>
            </div>
          </div>
        </button>
        {v.fx === "boop" && (
          <svg key={v.n} className="a1-pw-heart" width="22" height="20" viewBox="0 0 22 20" aria-hidden>
            <path d="M11 18C4 13 1 9.5 1 6a5 5 0 0 1 10-1.5A5 5 0 0 1 21 6c0 3.5-3 7-10 12z" fill="#ffb08a" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        )}
        {v.fx === "ko" && (
          <span className="a1-pw-ghost" aria-hidden>
            <Mascot mood="idle" size={Math.round(size * 0.55)} label={null} />
          </span>
        )}
        {bubble && (
          <p ref={bubRef} className={`a1-bub is-them is-peach a1-pw-say is-${v.line ? v.side : "r"}`} style={{ maxWidth: v.line ? v.room : 252 }} aria-hidden={v.line ? true : undefined}>
            {bubble}
          </p>
        )}
        <span id={hintId} hidden>{HINT}</span>
        {/* always mounted, so screen readers announce each new line */}
        <span className="a1-sr" aria-live="polite">{v.line ? v.sr : ""}</span>
      </div>
    </>
  );
}

/** Something the pet dragged in. Drag it by its title bar; the first light closes it. */
function Thing({ item, onMove, onSettle, onClose }: { item: Item; onMove: (x: number, y: number) => void; onSettle: () => void; onClose: () => void }) {
  const drag = useRef<null | { dx: number; dy: number }>(null);
  const gripHint = useId();
  return (
    <section
      className="a1-thing a1-thing-placed"
      style={{ left: item.x, top: item.y, rotate: `${item.tilt}deg` }}
      aria-label={TITLES[item.kind]}
    >
      <div
        className="a1-thing-bar"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { dx: e.clientX - item.x, dy: e.clientY - item.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          onMove(clamp(e.clientX - drag.current.dx, -60, W - 90), clamp(e.clientY - drag.current.dy, TOP, FLOOR - ITEM_H));
        }}
        onPointerUp={() => {
          drag.current = null;
          onSettle();
        }}
        onPointerCancel={() => {
          drag.current = null;
          onSettle();
        }}
      >
        <button type="button" className="a1-thing-close" aria-label={`close ${TITLES[item.kind]}`} onClick={onClose}>
          <span className="a1-lights" aria-hidden><i /><i /><i /></span>
        </button>
        {/* the title doubles as a keyboard handle: arrows move the window, shift for bigger steps */}
        <button
          type="button"
          className="a1-thing-grip"
          aria-label={`move ${TITLES[item.kind]}`}
          aria-describedby={gripHint}
          onBlur={onSettle}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 48 : 12;
            const d = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
            if (d) {
              e.preventDefault();
              onMove(clamp(item.x + d[0], -60, W - 90), clamp(item.y + d[1], TOP, FLOOR - ITEM_H));
            } else if (e.key === "Escape" || e.key === "Delete" || e.key === "Backspace") {
              e.preventDefault();
              onClose();
            }
          }}
        >
          {TITLES[item.kind]}
        </button>
        <span id={gripHint} hidden>arrow keys move it. escape closes it.</span>
      </div>
      <ThingFace kind={item.kind} note={item.note} />
    </section>
  );
}

/** The same window, small and inert, while the pet is dragging it in. */
function ThingWin({ kind, note }: { kind: Kind; note: string }) {
  return (
    <div className="a1-thing">
      <div className="a1-thing-bar">
        <span className="a1-lights"><i /><i /><i /></span>
        <span>{TITLES[kind]}</span>
      </div>
      <ThingFace kind={kind} note={note || "…"} />
    </div>
  );
}

/** Memes, all made of the blob. */
function ThingFace({ kind, note }: { kind: Kind; note: string }) {
  switch (kind) {
    case "cool":
      return (
        <div className="a1-meme">
          <Mascot mood="cool" size={66} label={null} />
          <p>me, after one check-in</p>
        </div>
      );
    case "fine":
      return (
        <div className="a1-meme is-fine">
          <div className="a1-meme-art">
            <svg className="a1-flames" viewBox="0 0 130 44" aria-hidden>
              <g fill="#ffb36b" stroke="#111" strokeWidth="2.2" strokeLinejoin="round">
                <path d="M4 44q-6-16 5-27q1 9 7 10q2-11-3-20q19 10 14 37z" />
                <path d="M98 44q-5-14 4-23q1 8 6 8q2-9-2-16q16 9 12 31z" />
                <path d="M112 44q-3-9 3-14q1 5 4 5q2-6-1-10q10 6 7 19z" fill="#ffd27a" />
              </g>
            </svg>
            <Mascot mood="fine" size={58} label={null} />
          </div>
          <p>line&rsquo;s out the door. this is fine.</p>
        </div>
      );
    case "expect":
      return (
        <div className="a1-meme is-two">
          <div><Mascot mood="proud" size={46} label={null} /><p>the place</p></div>
          <div><Mascot mood="closed" size={46} label={null} /><p>the hours</p></div>
        </div>
      );
    case "brain":
      return (
        <ol className="a1-meme is-brain">
          <li><Mascot mood="idle" size={30} label={null} /><p>go home</p></li>
          <li><Mascot mood="look" size={30} label={null} /><p>go to the place</p></li>
          <li className="is-glow"><Mascot mood="worth-it" size={30} label={null} /><p>go under the place</p></li>
        </ol>
      );
    default:
      return (
        <div className="a1-meme is-note">
          <p>{note}</p>
          <span><Mascot mood="idle" size={20} label={null} />blob</span>
        </div>
      );
  }
}
