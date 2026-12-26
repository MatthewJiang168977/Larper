import { demoEnabled } from "@/components/auth/demo-account";

// Scrapbook's theme for Clerk's sign-in and sign-up. It goes on the forms, and Clerk lays it over
// the theme on ClerkProvider (Larper OS's), one CSS property at a time: a property set there and
// not here would show through. clerk-appearance.test.ts fails if one is missing.
const ink = "var(--sb-ink)";
const quiet = "var(--sb-ink-quiet)";
const milk = "var(--sb-milk)";
const cherry = "var(--sb-cherry)";
const ui = "var(--sb-ui)";
const tap = "44px";
const focus = { outline: "3px solid var(--sb-mango)", outlineOffset: "2px", boxShadow: `0 0 0 2px ${ink}` };
// Labels, not sentences or someone's own data: lowercase, like the rest of Larper.
const label = { textTransform: "lowercase" as const };

const button = {
  minHeight: "50px",
  padding: "6px 20px",
  border: "0",
  borderRadius: "25px",
  backgroundColor: "var(--sb-button)",
  backgroundImage: "none",
  color: ink,
  fontFamily: ui,
  fontWeight: 700,
  fontSize: "17px",
  lineHeight: 1.2,
  letterSpacing: "normal",
  textTransform: "none" as const,
  boxShadow: "none",
  transition: "none",
  "&:hover": { backgroundColor: "#ccd5da", color: ink },
  "&:active": { transform: "scale(0.98)", backgroundColor: "#ccd5da", color: ink, boxShadow: "none" },
  "&:focus-visible": focus,
  "&:disabled": { backgroundColor: "var(--sb-button)", color: quiet, borderStyle: "none", boxShadow: "none" },
};
/** The one main action: cherry, with its stitches. */
const primary = {
  ...button,
  borderWidth: "0",
  backgroundColor: cherry,
  color: "#fff",
  outline: "1.5px dashed rgb(255 255 255 / 0.7)",
  outlineOffset: "-6px",
  "&:hover": { backgroundColor: "var(--sb-cherry-dark)", color: "#fff" },
  "&:active": { transform: "scale(0.98)", backgroundColor: "var(--sb-cherry-dark)", color: "#fff", boxShadow: "none" },
};
const field = {
  minHeight: "48px",
  backgroundColor: "#fff",
  border: `2px solid ${ink}`,
  boxShadow: "none",
  transition: "none",
  borderRadius: "12px",
  fontSize: "17px",
  "&::placeholder": { color: quiet, opacity: 1, textTransform: "lowercase" as const },
  "&:focus, &:focus-visible": focus,
};
const link = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: tap,
  color: ink,
  fontWeight: 700,
  textDecoration: "underline",
  textUnderlineOffset: "4px",
  "&:hover": { color: ink },
  "&:focus-visible": focus,
};
const flat = { background: "none", backgroundColor: "transparent", border: "none", borderRadius: 0, boxShadow: "none" };

const startHeader = { textAlign: "start" as const, "& > div": { alignItems: "flex-start", justifyItems: "start" } };

const appearance = {
  theme: "simple" as const,
  options: { socialButtonsVariant: "blockButton" as const, socialButtonsPlacement: "top" as const },
  variables: {
    colorPrimary: cherry,
    colorPrimaryForeground: "#fff",
    colorDanger: cherry,
    colorNeutral: ink,
    colorForeground: ink,
    colorMutedForeground: quiet,
    colorMuted: "var(--sb-button)",
    colorBackground: milk,
    colorInput: "#fff",
    colorInputForeground: ink,
    colorBorder: ink,
    colorRing: "var(--sb-mango)",
    colorShadow: ink,
    colorModalBackdrop: ink,
    fontFamily: ui,
    fontFamilyButtons: ui,
    fontFamilyMono: "ui-monospace, monospace",
    borderRadius: "12px",
  },
  elements: {
    rootBox: { width: "100%", minWidth: 0 },
    cardBox: { ...flat, width: "100%", maxWidth: "100%", overflow: "visible" },
    card: { ...flat, width: "100%", padding: "2px" },
    footer: { ...flat, borderTop: "none", margin: 0 },
    // Each step's title sits under the card's own heading, on the same edge and smaller.
    header: startHeader,
    identityPreview: { justifyContent: "flex-start", marginInline: 0 },
    headerTitle: { fontFamily: ui, fontWeight: 700, fontSize: "20px", letterSpacing: "normal", overflowWrap: "anywhere" as const },
    // Not lowercased: a step's subtitle can carry the visitor's own email address.
    headerSubtitle: { color: quiet, overflowWrap: "anywhere" as const },
    formButtonPrimary: primary,
    formFieldLabel: { fontSize: "15px", fontWeight: 700, color: ink, ...label },
    formFieldHintText: label,
    formFieldOptionalText: { color: quiet, ...label },
    footerActionText: { color: ink, fontSize: "15px", ...label },
    dividerText: { color: ink, fontSize: "15px", ...label },
    dividerLine: { backgroundColor: ink },
    badge: { ...label, color: ink, backgroundColor: "var(--sb-mango)", border: "none", boxShadow: "none" },
    socialButtonsBlockButton: { ...button, width: "100%" },
    alternativeMethodsBlockButton: button,
    formFieldInput: field,
    otpCodeFieldInput: field,
    formFieldInputShowPasswordButton: { minWidth: tap, minHeight: tap },
    button: { "&:focus-visible": focus },
    footerActionLink: { ...link, ...label, minWidth: tap, justifyContent: "center" },
    formFieldAction: link,
    formResendCodeLink: link,
    identityPreviewEditButton: { ...link, minWidth: tap },
    backLink: link,
    headerBackLink: link,
    formFieldErrorText: { color: cherry },
  },
};

export function scrapbookSignInAppearance(signUpMode: string | undefined) {
  const { elements } = appearance;
  // By invitation only, "Don't have an account? Sign up" leads nowhere (demo-account.ts).
  return { ...appearance, elements: demoEnabled(signUpMode) ? { ...elements, footerAction: { display: "none" } } : elements };
}

// With sign-ups restricted, Clerk shows an icon, a heading and a button that mails a made-up address
// (components/auth/clerk-appearance.ts says how these two are reached).
export const scrapbookSignUpAppearance = {
  ...appearance,
  elements: {
    ...appearance.elements,
    header: {
      ...startHeader,
      "& > div > svg:first-child": {
        boxSizing: "content-box" as const, padding: "9px", borderRadius: "50%", backgroundColor: "var(--sb-mango)", color: ink, alignSelf: "flex-start", marginInline: 0,
      },
    },
    card: { ...appearance.elements.card, "& > div:has(> .cl-button:only-child)": { display: "none" } },
  },
};
