"use client";

import { useSyncExternalStore } from "react";

const query = () => window.matchMedia?.("(prefers-reduced-motion: reduce)");
const subscribe = (changed: () => void) => {
  const media = query();
  media?.addEventListener("change", changed);
  return () => media?.removeEventListener("change", changed);
};

/** Whether this person asked for less motion. The same as motion's, without the library. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => !!query()?.matches, () => false);
