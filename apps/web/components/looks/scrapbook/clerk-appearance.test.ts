import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLERK_APPEARANCE } from "@/components/auth/clerk-appearance";
import { scrapbookSignInAppearance, scrapbookSignUpAppearance } from "./clerk-appearance";

const forms = { "sign in": scrapbookSignInAppearance("restricted"), "sign up": scrapbookSignUpAppearance };
type Styles = { [key: string]: string | number | Styles };

// Not in these two forms: the account window and its menu.
const ELSEWHERE = /^(modal|userButton|avatar)/;

/** Every property `under` sets, however deep, that `over` doesn't set again. */
const showingThrough = (under: Styles, over: Styles | undefined, at = ""): string[] =>
  Object.entries(under).flatMap(([key, value]) =>
    typeof value === "object" ? showingThrough(value, over?.[key] as Styles | undefined, `${at}${key} `)
      : over?.[key] === undefined ? [`${at}${key}`] : []);

describe.each(Object.entries(forms))("Clerk's %s form in scrapbook", (_, form) => {
  it("lets nothing of Larper OS's theme show through", () => {
    const provider = Object.fromEntries(Object.entries(CLERK_APPEARANCE.elements).filter(([key]) => !ELSEWHERE.test(key)));
    expect(showingThrough(provider as Styles, form.elements as unknown as Styles)).toEqual([]);
    expect(showingThrough(CLERK_APPEARANCE.variables, form.variables)).toEqual([]);
    expect(JSON.stringify(form)).not.toMatch(/larper-os|font-jetbrains/);
  });

  it("uses only colors and fonts scrapbook has", () => {
    const tokens = readFileSync(join(__dirname, "tokens.css"), "utf8");
    for (const [, name] of JSON.stringify(form).matchAll(/var\(--([a-z-]+)\)/g)) expect(tokens).toContain(`--${name}:`);
  });

  it("keeps every control at least 44px tall", () => {
    for (const key of ["footerActionLink", "formFieldAction", "formResendCodeLink", "identityPreviewEditButton", "backLink",
      "headerBackLink", "formFieldInputShowPasswordButton", "formButtonPrimary", "socialButtonsBlockButton", "formFieldInput", "otpCodeFieldInput"] as const) {
      expect(parseInt(form.elements[key].minHeight), key).toBeGreaterThanOrEqual(44);
    }
  });
});

it("hides sign-in's way to sign up only while sign-ups are by invitation", () => {
  expect(scrapbookSignInAppearance("restricted").elements).toHaveProperty("footerAction", { display: "none" });
  expect(scrapbookSignInAppearance(undefined).elements).not.toHaveProperty("footerAction");
});
