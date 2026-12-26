import type { ClerkProvider } from "@clerk/nextjs";
import type { ComponentProps } from "react";

// Larper's words on Clerk's sign-in and sign-up. Wording only: Clerk's steps, checks and
// security behaviour are unchanged. Clerk takes this on the provider, not on each form.
// Plain sentences for Clerk's errors: what happened, and what to do. Keys are Clerk's own codes.
const errors = {
  form_identifier_not_found: "We can't find an account with that email.",
  form_password_incorrect: "That password isn't right. Try again.",
  form_password_or_identifier_incorrect: "That email or password isn't right. Try again.",
  form_code_incorrect: "That code isn't right. Check it and try again.",
  form_param_nil: "Fill this in to continue.",
  form_param_format_invalid: "That doesn't look right. Check it and try again.",
  form_param_format_invalid__email_address: "Enter a full email address, like name@example.com.",
  form_identifier_exists__email_address: "An account with that email already exists. Try signing in.",
  form_password_length_too_short: "Use a longer password.",
  form_password_pwned: "That password has appeared in a data leak. Choose a different one.",
  form_password_pwned__sign_in: "That password has appeared in a data leak. Reset it to keep your account safe.",
  not_allowed_access: "Larper isn't open to new sign-ups with that email yet.",
  oauth_access_denied: "Google sign-in was cancelled. Try again, or use your email.",
  session_exists: "You're already signed in.",
} as const;

export const larperOsLocalization: NonNullable<ComponentProps<typeof ClerkProvider>["localization"]> = {
  socialButtonsBlockButton: "continue with {{provider|titleize}}",
  dividerText: "or",
  formFieldLabel__emailAddress: "email address",
  formButtonPrimary: "continue",
  signIn: { start: { title: "sign in to larper", titleCombined: "sign in to larper" } },
  signUp: {
    start: { title: "create your account", subtitle: "welcome in." },
    // Where an invitation's link leads while something, such as a password, is still needed. Clerk
    // can ask for more after it (a code), so it doesn't say this is the last step.
    continue: { title: "finish your account", subtitle: "almost in. just fill this out." },
    // Shown while sign-ups are restricted (Clerk's Restricted mode). No waitlist and no date:
    // an invitation email's link is the one way in. Clerk's "email support" button is dropped
    // (clerk-appearance.ts): no support inbox is set, so it would mail an address Clerk made up.
    restrictedAccess: {
      title: "invite only, for now.",
      subtitle: "larper is open to invited explorers while we test it. have an invite? use the link in your email.",
      actionText: "already have an account?",
      actionLink: "sign in",
    },
  },
  userProfile: { navbar: { account: "profile", security: "security" } },
  unstable__errors: errors,
};
