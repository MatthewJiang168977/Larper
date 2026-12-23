"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

// The quest sheet's movement: it follows a finger on the handle, and springs to where it
// rests. The same feel as the `motion` library gave it (use-sheet-drag.test.ts compares the
// two), without 44 KB of JavaScript in front of the quest card.

const STIFFNESS = 420;
const DAMPING = 40;
/** A press that has moved this far is a drag. */
const DRAG_PX = 3;
/** Past either end, the sheet follows this much of the finger's movement. */
const ELASTIC = 0.08;
/** A release's speed is taken over the last this many ms. */
const VELOCITY_MS = 100;

/** A spring from `from` to `to`, starting at `velocity` px/s: where it is after `ms`. */
export function spring(from: number, to: number, velocity: number) {
  const delta = to - from;
  const decay = DAMPING / 2;
  const freq = Math.sqrt(STIFFNESS - decay * decay);
  const a = (decay * delta - velocity) / freq;
  return (ms: number) => {
    const t = ms / 1000;
    const env = Math.exp(-decay * t);
    const sin = Math.sin(freq * t);
    const cos = Math.cos(freq * t);
    const y = to - env * (a * sin + delta * cos);
    const speed = env * ((decay * a + delta * freq) * sin + (decay * delta - a * freq) * cos);
    const done = Math.abs(speed) <= 2 && Math.abs(to - y) <= 0.5;
    return { y: done ? to : y, velocity: done ? 0 : speed, done };
  };
}

type Point = { y: number; at: number };

/** Speed at release, px/s, down is positive. */
export function releaseVelocity(points: Point[]) {
  const last = points[points.length - 1];
  let i = points.length - 1;
  while (i > 0 && last.at - points[i].at <= VELOCITY_MS) i--;
  // A long hold, then a flick: the press itself would dilute the flick.
  if (i === 0 && points.length > 2 && last.at - points[0].at > VELOCITY_MS * 2) i = 1;
  const ms = last.at - points[i].at;
  return ms > 0 ? ((last.y - points[i].y) / ms) * 1000 : 0;
}

/** Between 0 and `range` it follows exactly; past either end it resists. */
export function resist(y: number, range: number) {
  if (y < 0) return y * ELASTIC;
  return y > range ? range + (y - range) * ELASTIC : y;
}

interface Options {
  /** How far the sheet can go down from fully open, in px. */
  range: number;
  onStart: () => void;
  /** Let go: where it is, how fast it was going and how far the finger moved. */
  onEnd: (release: { y: number; velocity: number; moved: number }) => void;
}

function createSheet() {
  let el: HTMLElement | null = null;
  let options: Options | null = null;
  let y = 0;
  let velocity = 0;
  let frame = 0;
  let dragging = false;
  let endPress = () => {};

  const draw = (next: number) => {
    y = next;
    if (el) el.style.transform = y ? `translateY(${y}px)` : "none";
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    velocity = 0;
  };
  return {
    connect(to: HTMLElement | null, now: Options) {
      el = to;
      options = now;
    },
    /**
     * Straight there. Not under a finger: the sheet's size can change mid-drag (the map's
     * buttons arrive and move the notices by a pixel), and letting go settles it anyway.
     */
    set(to: number) {
      if (dragging) return;
      stop();
      draw(to);
    },
    /** Springs there, keeping the speed it has. Returns how to stop this spring, not a later one. */
    springTo(to: number) {
      const at = spring(y, to, velocity);
      cancelAnimationFrame(frame);
      const from = performance.now();
      let mine = 0;
      const step = () => {
        const now = at(performance.now() - from);
        velocity = now.velocity;
        draw(now.y);
        if (!now.done) frame = mine = requestAnimationFrame(step);
      };
      frame = mine = requestAnimationFrame(step);
      return () => cancelAnimationFrame(mine);
    },
    /** A press on the handle: from here the sheet follows this pointer until it lifts. */
    start(press: PointerEvent) {
      if (!press.isPrimary || press.button > 0) return;
      endPress();
      stop();
      const points: Point[] = [{ y: press.pageY, at: performance.now() }];
      let origin: number | null = null; // where the sheet was when the drag began
      const move = (e: PointerEvent) => {
        if (e.pointerId !== press.pointerId) return;
        const moved = e.pageY - press.pageY;
        points.push({ y: e.pageY, at: performance.now() });
        if (origin === null) {
          if (Math.hypot(e.pageX - press.pageX, moved) < DRAG_PX) return;
          origin = y;
          dragging = true;
          options?.onStart();
        }
        draw(resist(origin + moved, options?.range ?? 0));
      };
      const lift = (e: PointerEvent) => {
        if (e.pointerId !== press.pointerId) return;
        endPress();
        if (origin === null) return;
        points.push({ y: e.pageY, at: performance.now() });
        velocity = releaseVelocity(points);
        options?.onEnd({ y, velocity, moved: e.pageY - press.pageY });
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", lift);
      window.addEventListener("pointercancel", lift);
      endPress = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", lift);
        window.removeEventListener("pointercancel", lift);
        dragging = false;
        endPress = () => {};
      };
    },
    /** The sheet is going away. */
    end() {
      stop();
      endPress();
    },
  };
}

export function useSheetDrag(ref: RefObject<HTMLElement | null>, options: Options) {
  const [sheet] = useState(createSheet);
  useLayoutEffect(() => sheet.connect(ref.current, options));
  useLayoutEffect(() => sheet.end, [sheet]);
  return sheet;
}
