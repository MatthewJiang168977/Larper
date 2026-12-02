const osInk = "var(--larper-os-ink)";
const osPaper = "var(--larper-os-paper)";
const osWindow = "var(--larper-os-window)";
const osRed = "var(--larper-os-red)";
const osMutedInk = "var(--larper-os-disabled-ink)";
const osFocus = { outline: `2px solid ${osInk}`, outlineOffset: "2px", boxShadow: "none" };
const osLink = {
  color: osRed,
  textDecoration: "underline",
  textUnderlineOffset: "0.15em",
  "&:hover": { color: osRed },
  "&:focus-visible": osFocus,
};
const osPixel = "var(--larper-os-font-pixel), system-ui, sans-serif";
// Larper OS buttons (primitives.css): Jersey at button size on the window colour, a hard 1px
// offset shadow; pressed inverts to ink, disabled is dashed and flat.
const osButton = {
  minHeight: "var(--larper-os-tap-min)",
  padding: "5px 16px",
  border: `1px solid ${osInk}`,
  borderRadius: "var(--larper-os-radius-window)",
  backgroundColor: osWindow,
  backgroundImage: "none",
  color: osInk,
  fontFamily: osPixel,
  fontWeight: 400,
  fontSize: "25px",
  lineHeight: 1,
  letterSpacing: "normal",
  textTransform: "none",
  boxShadow: "var(--larper-os-shadow-raised)",
  transition: "none",
  "&:hover": { backgroundColor: "var(--larper-os-butter)", color: osInk },
  "&:active": { transform: "none", backgroundColor: osInk, color: osWindow, boxShadow: "none" },
  "&:focus-visible": osFocus,
  "&:disabled": {
    backgroundColor: "var(--larper-os-disabled)",
    color: osMutedInk,
    borderStyle: "dashed",
    boxShadow: "none",
  },
};
// The one primary action: pool with black text, a 2px border and the deeper offset shadow.
const osPrimaryButton = {
  ...osButton,
  backgroundColor: "var(--larper-os-pool)",
  borderWidth: "2px",
  boxShadow: "var(--larper-os-shadow-primary)",
  "&:hover": { backgroundColor: "var(--larper-os-pool-hover)", color: osInk },
};
// Clerk's words that are labels, not sentences or someone's own data: lowercase, like the rest of Larper.
const osLabel = { textTransform: "lowercase" as const };
const osField = {
  minHeight: "var(--larper-os-tap-min)",
  backgroundColor: osPaper,
  border: `1px solid ${osInk}`,
  boxShadow: "none",
  transition: "none",
  borderRadius: "var(--larper-os-radius-tag)",
  fontSize: "18px",
  "&::placeholder": { color: osMutedInk, opacity: 1, textTransform: "lowercase" },
  "&:focus, &:focus-visible": osFocus,
};

export const CLERK_APPEARANCE = {
  theme: "simple" as const,
  variables: {
    colorPrimary: "var(--larper-os-pool)",
    colorPrimaryForeground: osInk,
    colorDanger: osRed,
    colorNeutral: osInk,
    colorForeground: osInk,
    colorMutedForeground: osMutedInk,
    colorMuted: osWindow,
    colorBackground: osWindow,
    colorInput: osPaper,
    colorInputForeground: osInk,
    colorBorder: osInk,
    colorRing: osInk,
    colorShadow: osInk,
    colorModalBackdrop: osInk,
    fontFamily: "var(--larper-os-font-body), system-ui, sans-serif",
    fontFamilyButtons: "var(--larper-os-font-body), system-ui, sans-serif",
    fontFamilyMono: "var(--font-jetbrains), ui-monospace, monospace",
    borderRadius: "var(--larper-os-radius-tag)",
  },
  elements: {
    cardBox: { backgroundColor: osWindow, border: `1px solid ${osInk}`, boxShadow: "var(--larper-os-shadow-window)" },
    card: { backgroundColor: osWindow, boxShadow: "none" },
    footer: { background: osWindow, borderTop: `1px solid ${osInk}` },
    headerTitle: {
      fontFamily: "var(--larper-os-font-pixel), system-ui, sans-serif",
      fontWeight: 400,
      fontSize: "clamp(26px, 6vw, 32px)",
      letterSpacing: "normal",
      overflowWrap: "anywhere",
    },
    // Not lowercased: a step's subtitle can carry the visitor's own email address.
    headerSubtitle: { color: osMutedInk, overflowWrap: "anywhere" },
    formButtonPrimary: osPrimaryButton,
    formFieldLabel: { fontSize: "16px", fontWeight: 600, color: osInk, ...osLabel },
    formFieldHintText: osLabel,
    formFieldOptionalText: { color: osMutedInk, ...osLabel },
    footerActionText: { color: osInk, fontSize: "16px", ...osLabel },
    dividerText: { color: osInk, fontSize: "16px", ...osLabel },
    badge: { ...osLabel, color: osInk, backgroundColor: "var(--larper-os-butter)", border: `1px solid ${osInk}`, boxShadow: "none" },
    socialButtonsBlockButton: osButton,
    alternativeMethodsBlockButton: osButton,
    formFieldInput: osField,
    otpCodeFieldInput: osField,
    button: { "&:focus-visible": osFocus },
    footerActionLink: { ...osLink, ...osLabel },
    formFieldAction: osLink,
    formResendCodeLink: osLink,
    identityPreviewEditButton: osLink,
    backLink: osLink,
    headerBackLink: osLink,
    dividerLine: { backgroundColor: osInk },
    formFieldErrorText: { color: osRed },
    modalContent: "larper-os larper-os-clerk-modal",
    modalCloseButton: { "&:focus-visible": osFocus },
    userButtonPopoverCard: { backgroundColor: osWindow, border: `1px solid ${osInk}` },
    userButtonPopoverMain: { backgroundColor: osWindow },
    userButtonPopoverFooter: { background: osPaper, borderTop: `1px solid ${osInk}` },
    avatarBox: {
      backgroundColor: osWindow,
      border: `1px solid ${osInk}`,
      color: osInk,
      alignItems: "center",
      justifyContent: "center",
    },
  },
};

const tapLink = { ...osLink, display: "inline-flex", alignItems: "center", minHeight: "var(--larper-os-tap-min)" };
const flat = { background: "none", border: "none", borderRadius: 0, boxShadow: "none" };

// These forms sit inside an OSWindow, which supplies the only frame.
export const larperOsAuthAppearance = {
  theme: CLERK_APPEARANCE.theme,
  options: { socialButtonsVariant: "blockButton" as const, socialButtonsPlacement: "top" as const },
  variables: CLERK_APPEARANCE.variables,
  elements: {
    ...CLERK_APPEARANCE.elements,
    rootBox: { width: "100%", minWidth: 0 },
    cardBox: { ...flat, width: "100%", maxWidth: "100%", overflow: "visible" },
    card: { ...flat, width: "100%", padding: "4px 2px" },
    footer: { ...flat, margin: 0 },
    socialButtonsBlockButton: { ...osButton, width: "100%" },
    formButtonPrimary: osPrimaryButton,
    footerActionLink: { ...tapLink, ...osLabel, minWidth: "var(--larper-os-tap-min)", justifyContent: "center" },
    formFieldAction: tapLink,
    formResendCodeLink: tapLink,
    identityPreviewEditButton: { ...tapLink, minWidth: "var(--larper-os-tap-min)" },
    backLink: tapLink,
    headerBackLink: tapLink,
    formFieldInputShowPasswordButton: { minWidth: "var(--larper-os-tap-min)", minHeight: "var(--larper-os-tap-min)" },
  },
};

// Sign-up. With sign-ups restricted, Clerk shows its restrictedAccess screen instead of the form:
// an icon, the heading, and a button that mails a support address. Neither has an element key of
// its own (the icon is an unclassed svg first in cl-header; the button a bare cl-button straight
// under cl-card), so they are reached from the keys around them.
export const larperOsSignUpAppearance = {
  ...larperOsAuthAppearance,
  elements: {
    ...larperOsAuthAppearance.elements,
    // The icon as a primary action's tile: pool, black, 2px ink border, the deeper offset shadow.
    header: {
      "& > div > svg:first-child": {
        boxSizing: "content-box",
        padding: "8px",
        color: osInk,
        backgroundColor: "var(--larper-os-pool)",
        border: `2px solid ${osInk}`,
        borderRadius: "var(--larper-os-radius-window)",
        boxShadow: "var(--larper-os-shadow-primary)",
      },
    },
    // No support inbox is set, so Clerk would mail support@ its own host: drop the button with
    // its row, so no gap is left. The footer's "sign in" is the way on. The form's and Google's
    // buttons sit deeper (inside a form or cl-socialButtons), so this matches only that one.
    card: { ...larperOsAuthAppearance.elements.card, "& > div:has(> .cl-button:only-child)": { display: "none" } },
  },
};

export function larperOsAccountMenuAppearance(osClassName: string) {
  return {
    elements: {
      userButtonTrigger: "larper-quest-menu-link larper-quest-clerk-trigger",
      userButtonBox: "larper-quest-clerk-trigger-avatar",
      userButtonPopoverRootBox: "larper-os-account-menu-root",
      // The popover can render in a portal. Carry the OS tokens and fonts with it.
      userButtonPopoverCard: `${osClassName} larper-os-account-menu`,
      userButtonPopoverMain: "larper-os-account-menu-main",
      userPreviewTextContainer: "larper-os-account-menu-identity",
      userPreviewMainIdentifier: "larper-os-account-menu-name",
      userPreviewMainIdentifierText: "larper-os-account-menu-name",
      userPreviewSecondaryIdentifier: "larper-os-account-menu-email",
      userButtonPopoverActionButton: "larper-os-account-menu-action",
      userButtonPopoverCustomItemButton: "larper-os-account-menu-action",
      userButtonPopoverActionButtonIconBox: "larper-os-account-menu-icon",
      userButtonPopoverFooter: "larper-os-account-menu-footer",
    },
  };
}

type AvatarUser = {
  hasImage: boolean;
  firstName: string | null;
  lastName: string | null;
  username?: string | null;
  primaryEmailAddress?: { emailAddress: string } | null;
};

/** Up to two initials for a user: names first, then the username or email. */
export function avatarInitials(user: AvatarUser): string {
  const names = [user.firstName, user.lastName].map((n) => n?.trim()).filter(Boolean) as string[];
  const fallback = user.username?.trim() || user.primaryEmailAddress?.emailAddress.trim() || "";
  const letters = names.length ? names.map((n) => [...n][0]) : fallback ? [[...fallback][0]] : [];
  return letters.join("").toUpperCase();
}

// Clerk gives a user with no photo a generated violet image, which its avatar always
// shows over its own initials. For those users, hide that image and draw the initials
// in ink on the paper disc instead. A photo the user uploaded still shows.
export function avatarInitialsAppearance(user: AvatarUser | null | undefined) {
  const initials = user && !user.hasImage ? avatarInitials(user) : "";
  if (!initials) return undefined;
  return {
    elements: {
      avatarImage: { display: "none" },
      avatarBox: {
        // Sized to the disc, whichever avatar this is (28 px trigger, larger in the menu).
        containerType: "size",
        "&::after": {
          content: JSON.stringify(initials),
          fontFamily: "var(--larper-os-font-body), system-ui, sans-serif",
          fontWeight: 600,
          fontSize: "42cqi",
          lineHeight: 1,
          color: osInk,
        },
      },
    },
  };
}

const osBody = "var(--larper-os-font-body), system-ui, sans-serif";

// The profile sits inside the account page's OS window (striped title bar "account"), which
// is the one frame: Clerk's card, navbar header and sections draw no frame of their own.
// Section labels are lowercase body type, and its links and buttons are OS buttons.
export function userProfileAppearance(user: AvatarUser | null | undefined) {
  return {
    elements: {
      rootBox: "larper-os-clerk-profile",
      cardBox: { width: "100%", maxWidth: "100%", height: "auto", minHeight: 0, background: "none", border: "none", borderRadius: 0, boxShadow: "none" },
      card: { background: "none", border: "none", borderRadius: 0, boxShadow: "none" },
      navbar: "larper-os-clerk-profile-nav",
      navbarButton: "larper-os-clerk-profile-nav-button",
      pageScrollBox: { padding: "8px 0 0" },
      scrollBox: { background: "none", borderRadius: 0, boxShadow: "none" },
      headerTitle: { fontFamily: osBody, fontWeight: 600, fontSize: "20px", textTransform: "lowercase" },
      profileSectionTitle: "larper-os-clerk-profile-title",
      menuButton: { minWidth: "var(--larper-os-tap-min)", minHeight: "var(--larper-os-tap-min)" },
      accordionTriggerButton: { minHeight: "var(--larper-os-tap-min)" },
      navbarMobileMenuButton: { minWidth: "var(--larper-os-tap-min)", minHeight: "var(--larper-os-tap-min)" },
      profileSectionTitleText: { fontFamily: osBody, fontWeight: 600, fontSize: "16px", textTransform: "lowercase", color: osInk },
      profileSectionPrimaryButton: { ...osButton, textDecoration: "none", ...osLabel },
      formButtonPrimary: { ...osPrimaryButton, ...osLabel },
      formButtonReset: { ...osButton, ...osLabel },
      // Deleting an account goes through "your data" and DELETE /me, never Clerk's own button.
      "profileSection__danger": { display: "none" },
      "profilePage__danger": { display: "none" },
      ...avatarInitialsAppearance(user)?.elements,
    },
  };
}
