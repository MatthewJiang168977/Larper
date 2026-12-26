// The signed-out home page, in today's look. Built with NEXT_PUBLIC_LOOK=scrapbook, next.config.ts
// puts landing.scrapbook.ts here instead (components/quest/home.ts says why it's swapped). A look
// draws; what the page offers and does stays in app/page.tsx.
import { osPrimaryButtonClass } from "@/components/larper-os/primitives";

export { LarperLanding as Landing, LarperLandingLoading as LandingLoading } from "@/components/larper-os/landing";

/** `error`: why the demo didn't start. Unset, TryDemoButton's own. */
export const landingClasses: { demo: string; main: string; other: string; error?: string } = {
  demo: `${osPrimaryButtonClass} larper-landing-demo-button`,
  main: osPrimaryButtonClass,
  other: "larper-os-button",
};
