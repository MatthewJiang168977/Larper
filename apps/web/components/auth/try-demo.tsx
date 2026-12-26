"use client";

// "try the demo": a one-time sign-in token for the shared account (./demo-account.ts).
import { useSignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setDemo, track } from "@/lib/analytics";
import { ApiError, demoTicket, describeError } from "@/lib/api";
import { demoEnabled } from "./demo-account";

/** What to tell a visitor when the demo didn't start. */
export function demoError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 404) return "The demo isn't available here.";
    if (e.status === 429) return e.retryAfterS
      ? `Lots of demo sign-ins just now. Try again in ${e.retryAfterS} s.`
      : "Lots of demo sign-ins just now. Try again in a minute.";
    return describeError(e);
  }
  return "Couldn't start the demo. Try again.";
}

export function TryDemoButton({
  className,
  errorClassName = "max-w-xs text-sm text-oxblood",
  redirectTo = "/",
  labels = { idle: "try the demo", busy: "starting the demo…" },
}: {
  className?: string;
  errorClassName?: string;
  redirectTo?: string;
  labels?: { idle: string; busy: string };
}) {
  const { signIn } = useSignIn();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    // Not signed in yet, so not the demo account (this button is also on /sign-in).
    setDemo(false);
    track("demo_clicked");
    try {
      const ticket = await demoTicket();
      const signedIn = await signIn.ticket({ ticket });
      if (signedIn.error) throw signedIn.error;
      if (signIn.status !== "complete") throw new Error(`demo sign-in is ${signIn.status}`);
      const done = await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          // Signed in: recorded before leaving the page. "demo signed in" is the main
          // count of people trying Larper.
          setDemo(true);
          track("demo_signed_in");
          const url = decorateUrl(redirectTo);
          if (url.startsWith("http")) window.location.href = url;
          else router.push(url);
        },
      });
      if (done.error) throw done.error;
    } catch (e) {
      setError(demoError(e));
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-center gap-2">
      <button type="button" className={className} onClick={start} disabled={busy} aria-busy={busy}>
        {busy ? labels.busy : labels.idle}
      </button>
      {error && (
        <span role="alert" className={errorClassName}>
          {error}
        </span>
      )}
    </span>
  );
}

export interface DemoPanelClasses { panel: string; button: string; error?: string }
const OS_PANEL: DemoPanelClasses = { panel: "larper-os-auth-demo", button: "larper-os-button" };

// For visitors without an invitation. Quieter than sign-in's "continue", which is the primary.
export function DemoPanel({ signUpMode, classes = OS_PANEL }: { signUpMode: string | undefined; classes?: DemoPanelClasses }) {
  if (!demoEnabled(signUpMode)) return null;
  return (
    <section aria-label="demo" className={classes.panel}>
      <p>just looking? try the shared demo, no account needed.</p>
      <TryDemoButton className={classes.button} errorClassName={classes.error} />
    </section>
  );
}
