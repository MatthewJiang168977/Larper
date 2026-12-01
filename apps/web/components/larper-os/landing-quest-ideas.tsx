"use client";

import { useEffect, useState } from "react";

const EXAMPLE_SETS = [
  [
    "hojicha soft serve in a mall basement.",
    "a photobooth bar.",
    "the dumpling counter with no sign.",
  ],
  [
    "a jazz set in a room with ten seats.",
    "a tiny gallery above a shop.",
    "hand-pulled noodles at the counter.",
  ],
  [
    "a risograph zine off the back shelf.",
    "a waterfront detour before sunset.",
    "used records in the basement bins.",
  ],
];

const NEXT_SET_KEY = "larper:landing:next-quest-ideas";

export function LandingQuestIdeas() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    function showNextSet() {
      try {
        const saved = Number(window.localStorage.getItem(NEXT_SET_KEY));
        const next = Number.isInteger(saved) && saved >= 0 && saved < EXAMPLE_SETS.length ? saved : 0;
        setIndex(next);
        window.localStorage.setItem(NEXT_SET_KEY, String((next + 1) % EXAMPLE_SETS.length));
      } catch {
        // The server-rendered ideas also work when the browser blocks storage.
      }
    }

    // Keep the initial render stable and count a mount once under Strict Mode.
    const frame = requestAnimationFrame(showNextSet);
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) showNextSet();
    }
    window.addEventListener("pageshow", onPageShow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return (
    <>
      <h2 className="larper-landing-list-title">quest ideas</h2>
      <ul className="larper-landing-list">
        {EXAMPLE_SETS[index].map((idea) => <li key={idea}>{idea}</li>)}
      </ul>
    </>
  );
}
