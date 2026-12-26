// Stands in for auth.ts when the app is built in the scrapbook look.
export { ScrapbookAuthShell as AuthShell } from "@/components/looks/scrapbook/auth-shell";
export { scrapbookSignInAppearance as signInAppearance, scrapbookSignUpAppearance as signUpAppearance } from "@/components/looks/scrapbook/clerk-appearance";

export const authClasses = {
  loading: "sb-door-loading",
  demo: { panel: "sb-door-demo", button: "sb-button", error: "sb-door-error" },
};
