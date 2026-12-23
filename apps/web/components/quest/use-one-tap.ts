import { useEffect, useRef, useState } from "react";
import type { WasOpenAnswer, WorthItAnswer } from "@/lib/api";

// The two optional questions about a finished quest, and how answering one works, for every
// look. One tap answers (or ignore it: nothing waits on it). The buttons are disabled while it's
// sent; the thanks comes only once it's saved, and a failure lets them try again.

export const WAS_OPEN: { answer: WasOpenAnswer; label: string }[] = [
  { answer: "yes", label: "yes" },
  { answer: "no", label: "no" },
  { answer: "didnt_check", label: "didn't check" },
];
export const WORTH_IT: { answer: WorthItAnswer; label: string }[] = [
  { answer: "yes", label: "yes" },
  { answer: "meh", label: "meh" },
  { answer: "no", label: "no" },
];

/** `answer` is what's known to be saved; `onAnswer` sends one and rejects on failure. */
export function useOneTap<A extends string>({ answer, onAnswer }: { answer: A | null; onAnswer: (answer: A) => Promise<void> }) {
  const [pending, setPending] = useState<A | null>(null);
  const [failed, setFailed] = useState<A | null>(null);
  const thanksRef = useRef<HTMLParagraphElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  // Whether focus was in the question when it went: only then does it follow the thanks
  // (or the retry). Otherwise the question appears and goes without touching focus.
  const hadFocus = useRef(false);
  const [saved, setSaved] = useState(false);
  // Set at once, where state would still be the old value for a second tap.
  const sending = useRef(false);
  const thanks = answer !== null || saved;

  useEffect(() => {
    if (!hadFocus.current) return;
    if (thanks) thanksRef.current?.focus();
    else if (failed && pending === null) groupRef.current?.querySelector<HTMLElement>(`[data-answer="${failed}"]`)?.focus();
    else return;
    hadFocus.current = false;
  }, [thanks, failed, pending]);

  // Taken away while focus was in it (skipped, or an API that turns out not to have it):
  // focus goes to the done message, not to the page.
  useEffect(
    () => () => {
      if (hadFocus.current) document.querySelector<HTMLElement>("[data-done-message]")?.focus();
    },
    [],
  );

  const noteFocus = () => {
    hadFocus.current = !!groupRef.current?.contains(document.activeElement);
  };
  const choose = (choice: A) => {
    if (sending.current) return;
    sending.current = true;
    noteFocus();
    setFailed(null);
    setPending(choice);
    onAnswer(choice).then(
      () => {
        sending.current = false;
        setPending(null);
        setSaved(true);
      },
      () => {
        sending.current = false;
        setPending(null);
        setFailed(choice);
      },
    );
  };

  return { thanks, thanksRef, groupRef, choose, noteFocus, busy: pending !== null, failed: failed !== null };
}
