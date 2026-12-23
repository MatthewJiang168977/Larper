"use client";

import type { WorthItAnswer } from "@/lib/api";
import { OneTapQuestion } from "./one-tap-question";
import { WORTH_IT } from "./use-one-tap";

/** Under "was it open?": worth the walk? Optional, and skippable. */
export function WorthItQuestion(props: {
  answer: WorthItAnswer | null;
  onAnswer: (answer: WorthItAnswer) => Promise<void>;
  onSkip: () => void;
}) {
  return <OneTapQuestion label="worth it?" choices={WORTH_IT} {...props} />;
}
