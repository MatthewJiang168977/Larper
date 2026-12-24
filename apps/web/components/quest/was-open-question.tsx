"use client";

import type { WasOpenAnswer } from "@/lib/api";
import { OneTapQuestion } from "./one-tap-question";
import { WAS_OPEN } from "./use-one-tap";

/** The optional question under "done for today": was the place open? */
export function WasOpenQuestion(props: {
  answer: WasOpenAnswer | null;
  onAnswer: (answer: WasOpenAnswer) => Promise<void>;
}) {
  return <OneTapQuestion label="was it open?" choices={WAS_OPEN} {...props} />;
}
