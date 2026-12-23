"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { placeTypeOf } from "@/components/quest/place-types";
import { useOneTap, WAS_OPEN, WORTH_IT } from "@/components/quest/use-one-tap";
import type { QuestScreenModel } from "@/components/quest/use-quest-screen";
import { humanize } from "@/components/quest/why-lines";
import type { QuestView } from "@/lib/api";
import { fit, stickerFor } from "./art";
import { Note, PosterFrame } from "./quest-card";

/** Today's quest, done: that it counted, two questions you can ignore, and when the next one comes. */
export function FinishedCard({ screen, quest }: { screen: QuestScreenModel; quest: QuestView }) {
  const { place } = quest;
  const { wasOpen, worthIt, stampSlam, stampSlammed } = screen;
  const art = stickerFor(placeTypeOf(place.tags));
  // The sticker lands once, right after the check-in, and never for a quest that loads done.
  const [slap] = useState(stampSlam);
  useEffect(() => {
    if (slap) stampSlammed();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it lands
  }, []);
  return (
    <section className="sb-card" aria-label="Quest details" data-finished data-slap={slap || undefined}>
      <div className="sb-view">
        <div className="sb-scroller" tabIndex={0} role="group" aria-label="Finished quest">
          <div className="sb-scrolled">
            <div className="sb-title">
              <h1 className="sb-name" tabIndex={-1}>{place.name}</h1>
              <p className="sb-sub">{humanize(place.category)}</p>
            </div>
            <div className="sb-inside">
              <Note screen={screen} />
              {wasOpen && <Question label="was it open?" choices={WAS_OPEN} {...wasOpen} />}
              {worthIt && <Question label="worth it?" choices={WORTH_IT} {...worthIt} />}
              <p className="sb-done" data-done-message tabIndex={-1}>
                {screen.demo
                  ? "That's the demo's quest done. With your own account, the next one comes tomorrow."
                  : "Done for today. Your next quest comes tomorrow."}
              </p>
            </div>
            <PosterFrame line="that counts." />
          </div>
        </div>
      </div>
      <div className="sb-foot">
        <div className="sb-actions"><Link href="/journal" className="sb-button" data-main>open your journal</Link></div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
      <span className="sb-hero"><img src={art.src} alt="" {...fit(art, 160, 222)} /></span>
    </section>
  );
}

function Question<A extends string>({ label, choices, answer, onAnswer, onSkip }: {
  label: string;
  choices: { answer: A; label: string }[];
  answer: A | null;
  onAnswer: (answer: A) => Promise<void>;
  onSkip?: () => void;
}) {
  const id = useId();
  const { thanks, thanksRef, groupRef, choose, noteFocus, busy, failed } = useOneTap({ answer, onAnswer });
  if (thanks) return <p ref={thanksRef} className="sb-question" role="status" tabIndex={-1}><b>{label}</b> thanks, noted</p>;
  return (
    <div ref={groupRef} className="sb-question" role="group" aria-labelledby={id} aria-busy={busy}>
      <b id={id}>{label}</b>
      <div>
        {choices.map((c) => <button key={c.answer} data-answer={c.answer} disabled={busy} onClick={() => choose(c.answer)}>{c.label}</button>)}
        {onSkip && <button data-quiet disabled={busy} onClick={() => { noteFocus(); onSkip(); }}>skip</button>}
      </div>
      {failed && <p role="alert">couldn&apos;t save that, try again</p>}
    </div>
  );
}
