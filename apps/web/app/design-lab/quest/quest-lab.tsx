"use client";

import dynamic from "next/dynamic";

// One look's code and styles at a time, as in the app.
const Today = dynamic(() => import("./quest-screen-fixture").then((m) => m.QuestScreenFixture));
const Scrapbook = dynamic(() => import("./scrapbook-fixture").then((m) => m.ScrapbookFixture));

export function QuestLab({ scrapbook, state, time }: { scrapbook: boolean; state?: string; time?: string }) {
  return scrapbook ? <Scrapbook state={state} time={time} /> : <Today />;
}
