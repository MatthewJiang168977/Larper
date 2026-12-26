# Scrapbook's landing, sign-in and sign-up

**Goal:** with the look on, a signed-out visitor sees Larper in scrapbook from the first page through
Clerk's forms, and an invited person gets a heading that makes sense. This is PR 3 in
[real-screens.md](real-screens.md).
**Tier:** T3 (size 1, uncertainty 1, risk 2x2, reach 1 = 7: it touches auth pages) · **Status:** approved 2026-12-24, building (#233)
**Door:** two-way (unset the flag)

## Decided with the owner (2026-12-24)

| Question | Decision |
|---|---|
| The invited heading | Fixed in both looks, the one change with the flag off: "finish your account", "almost in. just fill this out." It has to stay true if Clerk asks for another step |
| Poster headlines | The real quest lines, not #192's |
| Dragging the landing's stickers | Not in this PR. [Its own small one](#next-dragging-the-landings-stickers) |
| Stickers at the top | Under 120 KB together on a phone. The rest load as people scroll. Space is kept for all of them |
| Sign-in layout | The blob above Clerk's form on a milk card, with the demo on a blue card below. The blob's line there is in its own voice, picked by the owner |
| Dropped | Neighborhoods on the posters, the rotating quest ideas, and the map wallpaper with its credit |

## Today

- `app/page.tsx` draws the landing page and its loading screen in Larper OS, whatever the flag says.
- `/sign-in` and `/sign-up` use `LarperOsAuthShell`: one window over a still of the map.
- Clerk's theme is on `ClerkProvider` (`app/layout.tsx`) and again on each form. Clerk layers the two, so
  anything scrapbook's theme leaves unset shows through from Larper OS.
- "Fill in missing fields" is Clerk's default title for `/sign-up/continue` (`signUp.continue`), where an
  invitation link leads while a detail, such as a password, is missing. `clerk-localization.ts` never set it.

## Design

Swap whole modules at build time, as `components/quest/home.ts` does. Two, so neither page loads the other's CSS:

| Module | Gives | Scrapbook's file |
|---|---|---|
| `components/front/landing.ts` | `Landing`, `LandingLoading` | `landing.scrapbook.ts` |
| `components/front/auth.ts` | `AuthShell`, `signInAppearance`, `signUpAppearance` | `auth.scrapbook.ts` |

The pages keep every decision: demo or sign-up, tracking, Suspense, Clerk. The looks only draw.
**Rejected:** `if (look)` with dynamic imports in the pages. Each page would ship both looks' CSS.

- Scrapbook's Clerk theme goes on the forms. The provider's stays Larper OS until PR 4 does the account pages.
- Both looks share Clerk's wording, because Clerk takes it only on the provider.
- `TryDemoButton` gains an optional class for its error line, unreadable on denim today. Same output without it.

## Slices, one PR

1. **Baseline tests on today's look.** Pushed alone, CI green in both builds before slice 2.
2. **The heading.**
3. **The seam**, with no visible change: the two modules, today's look only.
4. **Landing**, its loading screen and `/design-lab/landing?look=scrapbook`.
5. **Sign-in, sign-up and Clerk's theme**, and `/design-lab/auth?look=scrapbook`, with Clerk's real form on previews.

One owner, in order: the slices share the same files. Then two fresh reviews (plan and code; auth and
accessibility).

## Baseline tests to add (slice 1)

Already covered: words, links, fit, axe, tab order, the demo working and refused, loading on the auth pages.

| Missing | Why it matters |
|---|---|
| Text contrast against real pixels, all three pages | axe skips text over pictures |
| `/sign-up/continue`, `/sign-up?__clerk_ticket=…` and `/sign-in/factor-one` opened directly | where invited people land or refresh |
| The demo refused, on sign-in | only tested on the landing page |
| 320px wide, and text at 200% | small phones and large text |
| Reduced motion: nothing moves | today's wallpaper drifts |
| Nothing jumps while loading | pictures and fonts arrive late |
| What each page downloads, by type | the size half of "no slower" |
| "loading larper…" in a browser | listed as untested in `e2e/README.md` |
| Clerk's theme sets everything the provider's sets (with slice 5) | stops Larper OS leaking into scrapbook |

## Finish condition

- **Flag off:** same HTML and CSS as `main` on the three pages, JS within about 100 bytes. The heading is the
  one exception, if approved.
- **Flag on:** the suite, axe, 4.5:1 contrast, keyboard and reduced motion pass at 390 and 1280px, with no
  Larper OS font or CSS on these pages except the provider's Clerk theme.
- **Clerk's real forms:** its real interface code, run locally on made-up data as in #156: start, wrong password,
  code, invite only, continue. Then sign-in and sign-up on the PR's preview, on Clerk's development keys.
- **Speed:** before and after timings in a quiet window. Until then the PR says "timings pending".
- Screenshots at 390 and 1280px in both looks, beside #192.

## Next: dragging the landing's stickers

A small PR of its own, **after check-in's drag is merged and before pilot invites on 2027-01-25**. It reuses that
drag, so there's one copy.

- **It must not block scrolling on phones.** A finger that starts on a sticker and moves up or down scrolls the page.
  Only a sideways move, or a short hold first, picks the sticker up.
- The code loads after the page is usable, and only once the pile is on screen.
- Stickers stay out of the keyboard's way: they're decoration, and #192's 17 extra tab stops would come before the
  page's real links.
- Reduced motion: a sticker moves with no tilt or slap.
- **Done when:** a browser test scrolls a phone page by swiping up from the middle of the pile, a sideways drag moves a
  sticker, the page's download limits still hold, and the owner has tried it on a real phone.

## Not included

Account pages, onboarding, toasts, manifest (PR 4). Map, check-in and journal (another thread). Clerk's
other default headings. The flag, any Vercel or Clerk setting, any deploy.

## Collisions, 2026-12-24

The stickers thread (`Larper-stickers`) is editing `art.ts`, `bake-scrapbook.mjs` and `art.mjs`. This work gets its
own bake script and art file for the landing pictures. The map thread edits `e2e/screens.ts` and `looks.test.ts`:
small overlaps, solved by merging `main` in.
