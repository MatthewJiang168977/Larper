"use client";

import { useId } from "react";
import { OSButton } from "@/components/larper-os/primitives";
import { useOneTap } from "./use-one-tap";

/**
 * An optional one-tap question under "done for today" (useOneTap has the rules). With `onSkip`, a
 * "skip" button puts it away without answering.
 */
export function OneTapQuestion<A extends string>({
  label,
  choices,
  answer,
  onAnswer,
  onSkip,
}: {
  label: string;
  choices: { answer: A; label: string }[];
  answer: A | null;
  onAnswer: (answer: A) => Promise<void>;
  onSkip?: () => void;
}) {
  const labelId = useId();
  const { thanks, thanksRef, groupRef, choose, noteFocus, busy, failed } = useOneTap({ answer, onAnswer });

  if (thanks) {
    return (
      <p ref={thanksRef} role="status" tabIndex={-1} className="mt-3 text-sm text-ink-soft">
        thanks, noted
      </p>
    );
  }
  return (
    <div ref={groupRef} role="group" aria-labelledby={labelId} aria-busy={busy} className="mt-3">
      <p id={labelId} className="text-sm text-ink-soft">{label}</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {choices.map(({ answer: choice, label: text }) => (
          <OSButton key={choice} data-answer={choice} onClick={() => choose(choice)} disabled={busy}>
            {text}
          </OSButton>
        ))}
        {onSkip && (
          <OSButton
            disabled={busy}
            onClick={() => {
              noteFocus();
              onSkip();
            }}
          >
            skip
          </OSButton>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-oxblood">
          couldn&apos;t save that, try again
        </p>
      )}
    </div>
  );
}
