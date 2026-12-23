import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { larperOsClassName } from "@/app/larper-os";
import { demoEnabled } from "@/components/auth/demo-account";
import { TryDemoButton } from "@/components/auth/try-demo";
import { LarperLanding } from "@/components/larper-os/landing";
import { OSButton, OSMenuBar, OSWindow, osPrimaryButtonClass } from "@/components/larper-os/primitives";
import { Home as SignedInHome } from "@/components/quest/home";
import { TrackLanding } from "@/components/track-landing";

// The page comes in two parts: the static shell, then what depends on who's asking. If the
// shell paints first, React holds the second part back for 300 ms, so that a loading screen
// doesn't flash by. This has the browser wait with its first paint until the second part is
// here (its end is marked with this ID), so both can show at once. Not for long, though: after
// WAIT_MS the shell shows, "loading larper…" and all. (The link itself stays: it's React's to
// remove, and React fails if it's gone.) Browsers without `rel="expect"` paint
// the shell first.
const SECOND_PART = "home-ready";
const WAIT_MS = 500;
const paintTogether = (
  <>
    <link id="home-wait" rel="expect" href={`#${SECOND_PART}`} blocking="render" />
    <script dangerouslySetInnerHTML={{ __html: `setTimeout(function(){var l=document.getElementById("home-wait");if(l)l.removeAttribute("blocking")},${WAIT_MS})` }} />
  </>
);

export default function Home() {
  // Show reads the auth cookie, which is request-time data: with cacheComponents it
  // must sit inside Suspense so the static shell can still be prerendered.
  return (
    <>
      {paintTogether}
      <Suspense fallback={
        <main className={`${larperOsClassName} larper-landing`}>
          <OSMenuBar />
          <div className="larper-landing-stage">
            <div className="larper-landing-dock">
              <OSWindow title="larper" titleAs="h1"><p role="status">loading larper…</p></OSWindow>
            </div>
          </div>
        </main>
      }>
        <Show when="signed-out">
          <LarperLanding actions={
            <>
              <TrackLanding />
              {demoEnabled(process.env.NEXT_PUBLIC_SIGNUP_MODE) ? (
                <TryDemoButton className={`${osPrimaryButtonClass} larper-landing-demo-button`} />
              ) : (
                <SignUpButton>
                  <OSButton primary>start a quest log</OSButton>
                </SignUpButton>
              )}
              <SignInButton>
                <OSButton>sign in</OSButton>
              </SignInButton>
            </>
          } />
        </Show>

        <Show when="signed-in">
          <SignedInHome />
        </Show>
        <span id={SECOND_PART} hidden />
      </Suspense>
    </>
  );
}
