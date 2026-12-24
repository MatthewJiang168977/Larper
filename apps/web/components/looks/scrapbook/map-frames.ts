import type { Map as MLMap } from "maplibre-gl";

// Under 25 frames a second, half the time or more. Not 30: that's what a phone in low-power mode
// draws at when nothing is wrong.
const SLOW_MS = 40;
const ENOUGH = 60;

/**
 * Calls back once if the map can't keep up while it's being moved. The first load isn't counted:
 * everything is slow then. Neither is a tilted map: 3D has the flat colors already, so being slow
 * there says nothing about the drawn map.
 */
export function watchForStruggle(map: MLMap, onStruggle: () => void) {
  let frame = 0;
  let last = 0;
  let gaps: number[] = [];
  const next = (now: number) => {
    const tilted = map.getPitch() > 0;
    if (tilted) gaps = [];
    else if (last) gaps.push(now - last);
    last = tilted ? 0 : now;
    if (gaps.length === ENOUGH) {
      const middle = gaps.sort((a, b) => a - b)[ENOUGH / 2];
      gaps = [];
      if (middle > SLOW_MS) {
        stop();
        return onStruggle();
      }
    }
    frame = requestAnimationFrame(next);
  };
  const pause = () => cancelAnimationFrame(frame);
  const go = () => {
    pause();
    last = 0;
    frame = requestAnimationFrame(next);
  };
  const begin = () => {
    map.on("movestart", go);
    map.on("moveend", pause);
  };
  const stop = () => {
    pause();
    map.off("idle", begin);
    map.off("movestart", go);
    map.off("moveend", pause);
  };
  map.once("idle", begin);
  return stop;
}
