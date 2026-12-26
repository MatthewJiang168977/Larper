import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AuthMenuBar } from "./auth-menu-bar";
import { larperOsAuthAppearance } from "./clerk-appearance";
import { larperOsLocalization } from "./clerk-localization";
import {
  WALLPAPER_MAX_BYTES_2X, WALLPAPER_PHASES, WALLPAPER_SCALES, WALLPAPER_SIZES, wallpaperSrcSet, wallpaperUrl,
} from "./wallpaper-stills";

const web = join(__dirname, "../..");
const css = readFileSync(join(__dirname, "larper-os-auth.css"), "utf8");

// Image sizes read from the file headers, so the test needs no decoder.
function webpSize(b: Buffer) {
  expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  // Lossy WebP keeps its size in the VP8 frame header; extended files in VP8X.
  return b.toString("ascii", 12, 16) === "VP8X"
    ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
    : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
function avifSize(b: Buffer) {
  expect(b.toString("ascii", 4, 12)).toBe("ftypavif");
  // The image spatial extents box: 'ispe', 4 bytes of version and flags, then width and height.
  const at = b.indexOf("ispe", 0, "ascii");
  expect(at).toBeGreaterThan(0);
  return [b.readUInt32BE(at + 8), b.readUInt32BE(at + 12)];
}

describe("wallpaper stills", () => {
  const files = WALLPAPER_PHASES.flatMap((phase) =>
    (["phone", "desktop"] as const).flatMap((size) =>
      WALLPAPER_SCALES.flatMap((scale) =>
        (["avif", "webp"] as const).map((format) => ({
          url: wallpaperUrl(phase, size, scale, format), size, scale, format,
          width: WALLPAPER_SIZES[size].width * scale, height: WALLPAPER_SIZES[size].height * scale,
        })))));

  it.each(files)("$url is a $width x $height $format", ({ url, width, height, format }) => {
    const b = readFileSync(join(web, "public", url));
    expect(format === "avif" ? avifSize(b) : webpSize(b)).toEqual([width, height]);
  });

  // The 2x stills are the big ones; the AVIF is what current browsers fetch, so it carries the budget.
  it.each(files.filter((f) => f.scale === 2 && f.format === "avif"))("$url is within its budget", ({ url, size }) => {
    expect(statSync(join(web, "public", url)).size).toBeLessThanOrEqual(WALLPAPER_MAX_BYTES_2X[size]);
  });

  it("a size's srcset lists its 1x and 2x still", () => {
    expect(wallpaperSrcSet("day", "desktop", "avif")).toBe("/wallpaper/day-desktop.avif 1x, /wallpaper/day-desktop-2x.avif 2x");
  });

  it("fades the still in over 200ms, and not at all under reduced motion", () => {
    expect(css).toMatch(/\.larper-auth-wallpaper-still\s*\{[^}]*opacity:\s*0;[^}]*transition:\s*opacity 200ms/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.larper-auth-wallpaper-still\s*\{\s*transition:\s*none/);
  });

  it("drifts slowly by transform alone, never past its edge, and not at all under reduced motion", () => {
    const still = css.match(/\.larper-auth-wallpaper-still \{[^}]*\}/)![0];
    const [, seconds] = still.match(/animation: larper-auth-drift (\d+)s [a-z-]+ infinite alternate;/)!;
    expect(Number(seconds)).toBeGreaterThanOrEqual(60);
    expect(Number(seconds)).toBeLessThanOrEqual(120);
    const frames = css.match(/@keyframes larper-auth-drift \{([\s\S]*?)\n\}/)![1];
    expect(frames).not.toMatch(/(?:^|[\s{;])(?:top|left|right|bottom|width|height|margin|inset)\s*:/);
    // Zoom s leaves (s - 1) / 2 spare on each side; a pan of p% moves the picture p * s %.
    for (const [, scale, x, y] of frames.matchAll(/scale\(([\d.]+)\) translate\((-?[\d.]+)%, (-?[\d.]+)%\)/g)) {
      const spare = ((Number(scale) - 1) / 2) * 100;
      expect(Math.abs(Number(x)) * Number(scale)).toBeLessThan(spare);
      expect(Math.abs(Number(y)) * Number(scale)).toBeLessThan(spare);
    }
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.larper-auth-wallpaper-still\s*\{[^}]*animation:\s*none/);
  });
});

const osCss = readFileSync(join(web, "app/larper-os.css"), "utf8");

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const token = (name: string) => {
  const m = osCss.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"));
  if (!m) throw new Error(`missing token --${name}`);
  return m[1];
};

describe("the window's tint for the time of day", () => {
  it.each(WALLPAPER_PHASES)("%s: ink, links and muted text hold 4.5:1 on its tint", (phase) => {
    const tint = token(`larper-os-tint-${phase}`);
    for (const ink of ["larper-os-ink", "larper-os-red", "larper-os-disabled-ink"]) {
      expect(contrast(token(ink), tint), ink).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("is a light tint everywhere, night included", () => {
    for (const phase of WALLPAPER_PHASES) expect(luminance(token(`larper-os-tint-${phase}`)), phase).toBeGreaterThan(0.7);
  });

  it("starts as the day's tint, then follows data-phase", () => {
    expect(css).toMatch(/\.larper-os-auth \{\s*--larper-auth-tint: var\(--larper-os-tint-day\);/);
    for (const phase of ["dawn", "golden", "dusk", "night"]) {
      expect(css).toContain(`.larper-os-auth[data-phase="${phase}"] { --larper-auth-tint: var(--larper-os-tint-${phase}); }`);
    }
    expect(css).toMatch(/\.larper-auth-page \.larper-os-window \{ background: var\(--larper-auth-tint\); \}/);
  });
});

describe("one column, with nothing made up", () => {
  it("has no side pane, pins, flag, band, teaser or second window in the stylesheet", () => {
    expect(css).not.toMatch(/minimap|larper-auth-pin|larper-auth-flag|larper-auth-band|teaser|redacted|demo-window|larper-auth-split|larper-auth-pane|usericon/);
  });
});

describe("Clerk, themed only", () => {
  it("says what the design says", () => {
    expect(larperOsLocalization.socialButtonsBlockButton).toBe("continue with {{provider|titleize}}");
    expect(larperOsLocalization.signUp?.start).toMatchObject({
      title: "create your account",
      subtitle: "welcome in.",
    });
    expect(JSON.stringify(larperOsLocalization.signUp?.start)).not.toMatch(/invited/);
  });

  it("tells an invited person what's left, not \"Fill in missing fields\", and doesn't call it the last step", () => {
    const { title, subtitle } = larperOsLocalization.signUp?.continue ?? {};
    expect(title).toBe("finish your account");
    expect(subtitle).toBe("almost in. just fill this out.");
    expect(subtitle).not.toMatch(/last|final|one more/);
  });

  it("says sign-ups are invite-only in Larper's words, with no waitlist or date promised", () => {
    const r = larperOsLocalization.signUp?.restrictedAccess;
    expect(r).toMatchObject({ title: "invite only, for now.", actionText: "already have an account?", actionLink: "sign in" });
    expect(r?.subtitle).toMatch(/invite/);
    for (const text of Object.values(r ?? {})) {
      expect(text).toBe(String(text).toLowerCase());
      expect(text).not.toMatch(/waitlist|wait list|soon|support|20\d\d/i);
    }
  });

  it("writes each error as plain sentences, in the words the form uses", () => {
    const errors = Object.entries(larperOsLocalization.unstable__errors ?? {});
    expect(errors.map(([code]) => code)).toEqual(expect.arrayContaining([
      "form_identifier_not_found", "form_password_incorrect", "form_code_incorrect",
      "form_identifier_exists__email_address", "not_allowed_access", "oauth_access_denied", "session_exists",
    ]));
    for (const [code, text] of errors) expect(text, code).toMatch(/^[A-Z].*\.$/);
    // The button says "continue with Google" and the field "email address": errors don't invent others.
    expect(JSON.stringify(errors)).not.toMatch(/invit|log ?in\b/i);
  });

  it("keeps links and controls at least 44px tall", () => {
    const e = larperOsAuthAppearance.elements;
    for (const key of ["footerActionLink", "formFieldAction", "formResendCodeLink", "identityPreviewEditButton",
      "backLink", "headerBackLink", "formFieldInputShowPasswordButton", "formButtonPrimary",
      "socialButtonsBlockButton", "formFieldInput"] as const) {
      expect(e[key].minHeight, key).toBe("var(--larper-os-tap-min)");
    }
  });
});

describe("the menu bar", () => {
  const bar = (page: "sign in" | "sign up" | "account") => renderToStaticMarkup(createElement(AuthMenuBar, { page }));

  it("is the map screen's: larper (home), journal, account, with account as where you are", () => {
    const html = bar("account");
    const link = (text: string) => html.match(new RegExp(`<a [^>]*>${text}</a>`))?.[0] ?? "";
    expect(link("larper")).toContain('href="/"');
    expect(link("journal")).toContain('href="/journal"');
    expect(link("journal")).not.toContain("aria-current");
    expect(link("account")).toContain('href="/account"');
    expect(link("account")).toContain('aria-current="page"');
    expect(html).not.toMatch(/>me</);
  });

  it("has no clock, and signed out offers only the way home (and sign-in from sign-up)", () => {
    for (const page of ["sign in", "sign up", "account"] as const) expect(bar(page)).not.toMatch(/<time|clock/);
    expect(bar("sign in")).not.toMatch(/journal|account/);
    expect(bar("sign up")).toMatch(/href="\/sign-in"[^>]*>sign in</);
  });

  it("shows where you are in butter, as the map screen does", () => {
    expect(css).toMatch(/\.larper-auth-menu-link\[aria-current="page"\] \{ background: var\(--larper-os-butter\); \}/);
  });
});
