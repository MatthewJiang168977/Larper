// Which look the app wears (docs/plans/real-screens.md, "The flag"). Read when the app is
// built, so changing it takes a redeploy. Unset, or anything unknown: today's Larper OS.
export type Look = "larper-os" | "scrapbook";

export const LOOK: Look = process.env.NEXT_PUBLIC_LOOK === "scrapbook" ? "scrapbook" : "larper-os";
