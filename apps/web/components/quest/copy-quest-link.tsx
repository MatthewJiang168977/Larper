"use client";

import { useEffect, useRef, useState } from "react";
import { questLink, type SharedQuest } from "@/lib/quest-link";

const COPIED_MS = 2000;

/** "copy link": says "link copied" for a moment, or shows the link when the browser won't copy it. */
export function CopyQuestLink({ place }: { place: SharedQuest }) {
  const [state, setState] = useState<"idle" | "copied" | "blocked">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      // First thing in the tap: Safari refuses a copy that comes after other async work.
      await navigator.clipboard.writeText(questLink(place, window.location.origin));
      setState("copied");
      timer.current = setTimeout(() => setState("idle"), COPIED_MS);
    } catch {
      setState("blocked"); // No permission, an in-app browser, or not HTTPS.
    }
  };

  return (
    <>
      <button type="button" className="larper-quest-copy" onClick={copy}>
        {state === "copied" ? "link copied" : "copy link"}
      </button>
      <span role="status" className="sr-only">
        {state === "copied" && "Link copied."}
        {state === "blocked" && "Your browser didn't copy the link. Select it and copy it yourself."}
      </span>
      {state === "blocked" && (
        <label className="larper-quest-copy-manual">
          Your browser didn&apos;t copy the link. Select it and copy it yourself.
          <input readOnly value={questLink(place, window.location.origin)} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}
