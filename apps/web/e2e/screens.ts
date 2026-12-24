import type { Page } from "@playwright/test";

// How the tests find things: by role and accessible name, never by class, test id or place on
// the screen. These names are the contract a redesign keeps. When a name changes on purpose,
// it changes here, once.

/** The look the app under test is built in (`NEXT_PUBLIC_LOOK`). Only some names differ. */
export const SCRAPBOOK = process.env.NEXT_PUBLIC_LOOK === "scrapbook";

const literally = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

export function questScreen(page: Page) {
  const card = page.getByRole("region", { name: SCRAPBOOK ? /^(quest|backup) details$/i : "Quest details" });
  const details = card.getByRole("button", { name: /^quest details/i });
  const map = page.getByRole("region", { name: "Map of nearby quests" });
  return {
    card,
    /** The card's handle: tap or drag it. */
    details,
    place: (name: string) => card.getByRole("heading", { name, exact: true }),
    accept: button(page, "accept quest"),
    skip: button(page, "skip"),
    checkIn: button(page, SCRAPBOOK ? "i'm here" : "i went"),
    /** Sets the quest aside. Scrapbook asks why first, and calls it "drop it" once accepted. */
    notToday: SCRAPBOOK ? page.getByRole("button", { name: /^(not today|drop it)$/ }) : button(page, "not today"),
    checkAgain: button(page, "check again"),
    tryAgain: button(page, "try again"),
    refusal: card.getByRole("alert"),
    done: card.getByText("Done for today."),
    whyNot: SCRAPBOOK ? card.getByRole("list", { name: "why not?" }) : page.getByRole("region", { name: "Why not today?" }),
    /** Says the map is somewhere the person isn't. */
    standIn: page.getByRole("region", { name: "Map area" }),
    leads: card.getByRole("navigation", { name: SCRAPBOOK ? "Backups nearby" : "Leads" }),
    /** Scrapbook's say what they are too: "Tea Counter, today's quest", "2. Tea Counter, a backup". */
    pin: (name: string) => map.getByRole("button", SCRAPBOOK
      ? { name: new RegExp(`^(${literally(name)}, today's quest|\\d+\\. ${literally(name)}, a backup)$`) }
      : { name, exact: true }),
    /** Opens the details, unless they already are (a wide screen starts with them open). */
    async openDetails() {
      if (SCRAPBOOK) return; // on the card already
      if ((await details.getAttribute("aria-expanded")) === "false") await details.click();
    },
  };
}

const legalLinks = (page: Page) => {
  const nav = page.getByRole("navigation", { name: "about larper" });
  const link = (name: string) => nav.getByRole("link", { name, exact: true });
  return { privacy: link("privacy"), terms: link("terms"), credits: link("credits") };
};

export function landingScreen(page: Page) {
  return {
    heading: page.getByRole("heading", { level: 1, name: "larper", exact: true }),
    pitch: page.getByText("one quest a day: the most niche spot near you that fits your taste."),
    ideasHeading: page.getByRole("heading", { name: "quest ideas" }),
    ideas: page.getByRole("main").getByRole("list").getByRole("listitem"),
    demo: button(page, "try the demo"),
    signIn: button(page, "sign in"),
    legal: legalLinks(page),
  };
}

/** /sign-in and /sign-up around Clerk's form. The form is Clerk's: the stand-in draws none. */
export function authScreen(page: Page) {
  const demo = page.getByRole("region", { name: "demo" });
  return {
    heading: (name: "sign in" | "new account") => page.getByRole("heading", { level: 1, name, exact: true }),
    loading: (form: "sign-in" | "sign-up") => page.getByRole("status").filter({ hasText: `loading ${form}…` }),
    home: page.getByRole("link", { name: "larper", exact: true }),
    /** The menu's link, on sign-up only. */
    signIn: page.getByRole("link", { name: "sign in", exact: true }),
    demoPanel: demo,
    demo: demo.getByRole("button", { name: "try the demo", exact: true }),
    legal: legalLinks(page),
  };
}

/** /account/your-data: Larper's page inside Clerk's account window. */
export function yourDataScreen(page: Page) {
  const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
  const confirm = (title: string, action: string) => ({
    word: dialog(title).getByRole("textbox", { name: /type .delete. to go ahead/ }),
    go: dialog(title).getByRole("button", { name: action, exact: true }),
    dialog: dialog(title),
  });
  return {
    deleteHistory: button(page, "delete my history"),
    deleteAccount: button(page, "delete my account"),
    history: confirm("delete your history?", "delete my history"),
    account: confirm("delete your account?", "delete my account"),
    status: page.getByRole("status"),
  };
}

export function onboardingScreen(page: Page) {
  return {
    card: (title: string) => page.getByRole("heading", { name: title, exact: true }),
    like: page.getByRole("button", { name: /into it/i }),
    pass: page.getByRole("button", { name: /not really/i }),
    undo: page.getByRole("button", { name: /undo/i }),
    finished: page.getByRole("heading", { name: "your quest log is open" }),
    toQuest: page.getByRole("link", { name: /today.s quest/i }),
  };
}

export function journalScreen(page: Page) {
  const entries = page.getByRole("list", { name: "quest history" }).getByRole("listitem");
  return {
    heading: page.getByRole("heading", { name: "field journal" }),
    entries,
    entry: (name: string) => entries.filter({ hasText: name }),
    empty: page.getByRole("heading", { name: "no check-ins yet" }),
    toMap: page.getByRole("link", { name: /back to the map/i }),
    retry: button(page, "try again"),
  };
}
