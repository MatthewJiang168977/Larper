// What's around Clerk's sign-in and sign-up forms, and the theme on them, in today's look. Built
// with NEXT_PUBLIC_LOOK=scrapbook, next.config.ts puts auth.scrapbook.ts here instead.
import type { DemoPanelClasses } from "@/components/auth/try-demo";

export { LarperOsAuthShell as AuthShell } from "@/components/auth/larper-os-auth-shell";
export { larperOsSignUpAppearance as signUpAppearance } from "@/components/auth/clerk-appearance";
export { signInAppearance } from "@/components/auth/demo-account";

export const authClasses: { loading: string; demo?: DemoPanelClasses } = { loading: "larper-os-auth-loading" };
