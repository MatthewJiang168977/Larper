"use client";
import { createContext, useContext, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
/** `live` is false in shot mode and when the motion tweak is off: the pet sits at home. */
export const PetWorld = createContext<{ mode: PetMode; live: boolean }>({ mode: "stays", live: false });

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
type View = { act: Act; mood: Mood; facing: 1 | -1; fx: Fx; carrying: Kind | null; line: string | null; side: "l" | "r"; atHome: boolean; n: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const NOTES = [
  "touch grass. or concrete. either counts.",
  "the soft serve place closes at 9. just saying.",
  "you've looked at this card three times. go.",
  "the best door is the one nobody uses.",
  "i ate the receipt. sorry.",
] as const;
const KINDS: readonly Kind[] = ["cool", "fine", "expect", "brain", "note", "note"];
const TITLES: Record<Kind, string> = {
  cool: "deal-with-it.png",
  fine: "this-is-fine.png",
  expect: "expectations.png",
  brain: "big-brain.png",
  note: "note-from-blob.txt",
};
const DROP_LINES = ["here.", "for you.", "found this.", "you're welcome."] as const;
const DISTRESS = ["tantrum", "flee", "ko", "cry"] as const;
const ITEM_W = 150;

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
};

export function Pet({ size, home, pose, rest = "pose", say, label }: Props) {
  const world = useContext(PetWorld);
  const w = size;
  const h = Math.round(size * 0.94);
  const restMood: Mood = rest === "nap" ? "closed" : pose;
  const root = useRef<HTMLDivElement>(null);
  const swing = useRef<HTMLDivElement>(null);
  const api = useRef<null | { down: (e: ReactPointerEvent) => void; move: (e: ReactPointerEvent) => void; up: (e: ReactPointerEvent) => void; boop: () => void; fetch: () => void }>(null);
  const [v, setV] = useState<View>({ act: rest === "nap" ? "nap" : "home", mood: restMood, facing: 1, fx: null, carrying: null, line: null, side: "r", atHome: true, n: 0 });
  const [items, setItems] = useState<Item[]>([]);
  const [prints, setPrints] = useState<{ id: number; x: number; y: number }[]>([]);
  const modeRef = useRef(world.mode);
  const itemsRef = useRef(items);
  useEffect(() => {
    modeRef.current = world.mode;
    itemsRef.current = items;
  });

  useEffect(() => {
    const el = root.current;
    const sw = swing.current;
    const phone = el?.closest<HTMLElement>(".lab-phone");
    if (!el || !sw || !phone) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const live = world.live && !reduce;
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
      carrying: null as Kind | null,
    };
    let gen = 0;
    const pending = new Set<() => void>();
    let target: null | { x: number; y: number; speed: number; done: () => void } = null;
    let raf = 0;
    let last = performance.now();
    let walked = 0;
    let foot = 1;
    let ids = 0;

    const view = (p: Partial<View>) => {
      if (p.facing) P.facing = p.facing;
      if (p.act) P.act = p.act;
      if (p.atHome !== undefined) P.atHome = p.atHome;
      if ("carrying" in p) P.carrying = p.carrying ?? null;
      if (p.line) p.side = P.x + w / 2 < W / 2 ? "r" : "l";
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
        target = { x, y, speed, done: () => { pending.delete(cancel); target = null; resolve(); } };
      });
    const swallow = (e: unknown) => {
      if (e !== CANCEL) console.error(e);
    };
    /** Run one sequence; anything already running is cancelled first. Life resumes after. */
    const run = (fn: () => Promise<void>) => {
      interrupt();
      const g = gen;
      fn().then(() => {
        if (g === gen) void life();
      }, swallow);
    };

    const bounds = () => ({ x0: 8, x1: W - w - 8, y0: TOP, y1: FLOOR - h });
    const somewhere = () => {
      const b = bounds();
      for (let i = 0; i < 6; i++) {
        const x = rand(b.x0, b.x1);
        const y = rand(b.y0, b.y1);
        if (Math.hypot(x - P.x, y - P.y) > 90) return { x, y };
      }
      return { x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) };
    };
    const speed = () => (modeRef.current === "gremlin" ? 105 : 70);

    // behaviours
    const goHome = async () => {
      view({ act: "walk", mood: "idle", fx: null, line: null });
      await go(home.x, home.y, speed());
      view({ act: rest === "nap" ? "nap" : "home", mood: restMood, facing: 1, atHome: true });
    };
    const wander = async () => {
      const p = somewhere();
      view({ act: "walk", mood: "idle", line: null, atHome: false });
      await go(p.x, p.y, speed());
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
        const p = somewhere();
        await go(p.x, p.y, 300);
      }
      view({ act: "idle", mood: "idle" });
    };
    const dropItem = (kind: Kind) => {
      const x = clamp(P.facing < 0 ? P.x - ITEM_W + 22 : P.x + w - 22, 4, W - ITEM_W - 4);
      const y = clamp(P.y + h * 0.15 - 30, TOP, FLOOR - 150);
      setItems((xs) => [...xs, { id: ++ids, kind, x, y, tilt: rand(-6, 6), note: pick(NOTES) }]);
      view({ carrying: null });
    };
    /** `eager`: you asked, so it runs. */
    const fetch = async (eager = false) => {
      const max = modeRef.current === "gremlin" ? 4 : 2;
      if (itemsRef.current.length >= max) setItems((xs) => xs.slice(1)); // the oldest one goes
      const side: 1 | -1 = offHome ? (home.x < 0 ? -1 : 1) : P.x + w / 2 < W / 2 ? -1 : 1;
      const offX = side < 0 ? -w - 24 : W + 24;
      if (P.x > -w && P.x < W) {
        view({ act: eager ? "run" : "walk", mood: "idle", line: null });
        await go(offX, clamp(P.y, TOP, FLOOR - h), eager ? 280 : speed() * 1.2);
      }
      P.x = offX;
      await sleep(eager ? rand(400, 700) : rand(700, 1500));
      let kind = pick(KINDS);
      if (kind === P.lastKind) kind = pick(KINDS);
      P.lastKind = kind;
      view({ act: "walk", mood: "idle", carrying: kind });
      const b = bounds();
      const x = side < 0 ? rand(b.x0 + 120, W / 2) : rand(W / 2 - w, b.x1 - 120);
      // walks in backwards, facing the thing it's dragging
      await go(x, rand(b.y0 + 20, b.y1 - 40), speed() * (eager ? 1.2 : 0.7), side);
      view({ act: "idle" });
      await sleep(250);
      dropItem(kind);
      view({ line: pick(DROP_LINES), mood: "happy" });
      await sleep(1500);
      view({ line: null, mood: "idle" });
      if (offHome && Math.random() < 0.6) await goHome();
    };

    const choose = (): (() => Promise<void>) => {
      const roam = live && modeRef.current !== "stays";
      if (!roam) return P.atHome ? async () => {} : goHome;
      if (rest === "nap" && P.awake <= 0) {
        if (!P.atHome) return goHome;
        return P.act === "nap" ? async () => {} : async () => view({ act: "nap", mood: "closed", facing: 1 });
      }
      if (P.awake > 0) P.awake--;
      const gremlin = modeRef.current === "gremlin";
      if (offHome && P.atHome) return Math.random() < (gremlin ? 0.8 : 0.5) ? () => fetch() : async () => {};
      const opts: [number, () => Promise<void>][] = [
        [P.atHome ? 3 : 4, wander],
        [gremlin ? 3.2 : 1.3, () => fetch()],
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
        await go(side < 0 ? -w - 30 : W + 30, P.y, 360);
        await sleep(1700);
        P.x = side < 0 ? -w * 0.52 : W - w * 0.48;
        apply();
        view({ act: "idle", mood: "suspicious", facing: side < 0 ? 1 : -1, fx: "peek" });
        await sleep(1700);
        view({ fx: null, act: "walk", mood: "idle" });
        await go(side < 0 ? rand(20, 110) : W - w - rand(20, 110), P.y, speed());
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
        await sleep(2800);
        view({ line: null, mood: "fine" });
        await sleep(900);
        view({ fx: null, mood: "idle" });
      },
    };
    const boop = () => {
      if (!live) return;
      if (P.suppressClick) {
        P.suppressClick = false;
        return;
      }
      if (P.busy) return;
      const now = performance.now();
      P.clicks = [...P.clicks.filter((t) => now - t < 2600), now];
      const n = P.clicks.length;
      if (rest === "nap") P.awake = 3;
      P.n++;
      if (n >= 5) {
        P.clicks = [];
        let kind = pick(DISTRESS);
        if (kind === P.lastDistress) kind = pick(DISTRESS.filter((k) => k !== P.lastDistress));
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
        view({ fx: wild ? "dizzy" : null, line: wild ? "the room is spinning." : pick(["rude.", "ok.", "i can walk."]) });
        await sleep(wild ? 2000 : 1100);
        view({ fx: null, line: null, mood: "idle" });
      });
    };

    api.current = {
      down: (e) => {
        if (!live || e.button !== 0) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // synthetic events in tests have no capturable pointer
        }
        P.ptr = toPhone(e);
        P.ptrT = e.timeStamp;
        P.pv = { x: 0, y: 0 };
        P.down = { x: e.clientX, y: e.clientY, grabbed: false };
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
          P.down.grabbed = true;
          grab();
        }
      },
      up: () => {
        if (P.down?.grabbed) release();
        P.down = null;
      },
      boop,
      // double-click: "go get me something". Cancels the two boops it took to ask.
      fetch: () => {
        if (P.busy || P.mode !== "ground") return;
        P.clicks = [];
        if (rest === "nap") P.awake = 3;
        run(async () => {
          view({ fx: null, mood: "happy", line: "on it." });
          await sleep(600);
          view({ line: null });
          await fetch(true);
        });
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
        const L = h * 0.62;
        P.om += (-(G / L) * Math.sin(P.th) + (ax / L) * Math.cos(P.th) - 3.2 * P.om) * dt;
        P.th = clamp(P.th + P.om * dt, -1.2, 1.2);
        P.maxTh = Math.max(P.maxTh, Math.abs(P.th));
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
        if (P.y >= P.landY && P.vy > 0) {
          P.y = P.landY;
          if (P.vy > 800) {
            P.vy = -P.vy * 0.32; // one small bounce
          } else {
            P.mode = "ground";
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
          const step = target.speed * dt;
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
              const id = ++ids;
              const px = P.x + w * 0.5 + foot * w * 0.13;
              const py = P.y + h - 5;
              setPrints((ps) => [...ps.slice(-18), { id, x: px, y: py }]);
            }
          }
        }
      }
      apply();
      raf = requestAnimationFrame(frame);
    };

    apply();
    if (!live) {
      api.current = null;
      return;
    }
    phone.addEventListener("pointermove", look);
    phone.addEventListener("pointerleave", unlook);
    raf = requestAnimationFrame(frame);
    void life();
    return () => {
      interrupt();
      cancelAnimationFrame(raf);
      phone.removeEventListener("pointermove", look);
      phone.removeEventListener("pointerleave", unlook);
      api.current = null;
    };
    // home, pose and size are fixed per screen; a change of `live` restarts the pet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.live]);

  const bubble = v.line ?? (say && v.atHome && v.act === "home" && !v.fx ? say : null);
  const carrySide = v.facing < 0 ? { right: w - 18 } : { left: w - 18 };

  return (
    <>
      <div className="a1-prints" aria-hidden>
        {prints.map((p) => <i key={p.id} style={{ left: p.x, top: p.y }} />)}
      </div>
      {items.map((it) => (
        <Thing
          key={it.id}
          item={it}
          onMove={(x, y) => setItems((xs) => xs.map((o) => (o.id === it.id ? { ...o, x, y } : o)))}
          onClose={() => setItems((xs) => xs.filter((o) => o.id !== it.id))}
        />
      ))}
      <div
        ref={root}
        className={`a1-pw act-${v.act}${v.fx ? ` fx-${v.fx}` : ""}${v.facing < 0 ? " is-left" : ""}`}
        style={{ width: w, height: h, transform: `translate3d(${home.x}px, ${home.y}px, 0)` }}
      >
        <span className="a1-pw-shadow" aria-hidden />
        {v.carrying && (
          <div className={`a1-pw-carry ${v.facing < 0 ? "is-l" : "is-r"}`} style={carrySide} aria-hidden>
            <ThingWin kind={v.carrying} note="" />
          </div>
        )}
        <button
          type="button"
          className="a1-pw-hit"
          aria-label={label}
          onPointerDown={(e) => api.current?.down(e)}
          onPointerMove={(e) => api.current?.move(e)}
          onPointerUp={(e) => api.current?.up(e)}
          onPointerCancel={(e) => api.current?.up(e)}
          onClick={() => api.current?.boop()}
          onDoubleClick={() => api.current?.fetch()}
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
            <Mascot mood="idle" size={Math.round(size * 0.42)} label={null} />
          </span>
        )}
        {bubble && (
          <p className={`a1-bub is-them is-peach a1-pw-say is-${v.side}`} role={v.line ? "status" : undefined}>
            {bubble}
          </p>
        )}
      </div>
    </>
  );
}

/** Something the pet dragged in. Drag it by its title bar; the first light closes it. */
function Thing({ item, onMove, onClose }: { item: Item; onMove: (x: number, y: number) => void; onClose: () => void }) {
  const drag = useRef<null | { dx: number; dy: number }>(null);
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
          onMove(clamp(e.clientX - drag.current.dx, -60, W - 90), clamp(e.clientY - drag.current.dy, TOP, H - 120));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <button type="button" className="a1-thing-close" aria-label={`close ${TITLES[item.kind]}`} onClick={onClose}>
          <span className="a1-lights" aria-hidden><i /><i /><i /></span>
        </button>
        <span>{TITLES[item.kind]}</span>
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
          <p>me after one (1) check-in</p>
        </div>
      );
    case "fine":
      return (
        <div className="a1-meme is-fine">
          <div className="a1-meme-art">
            <svg className="a1-flames" viewBox="0 0 130 36" preserveAspectRatio="none" aria-hidden>
              <g fill="#ffb36b" stroke="#111" strokeWidth="2" strokeLinejoin="round">
                <path d="M6 36q-6-13 4-22q1 7 6 8q2-9-3-16q16 8 12 30z" />
                <path d="M100 36q-5-11 3-18q1 6 5 6q2-7-2-12q13 7 10 24z" />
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
