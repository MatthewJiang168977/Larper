# A1 on the real screens

**Goal:** Larper's signed-in screens, and the pages around them, look and feel like A1
(`/lab/a1`), with the same data, rules and accessibility as today.
**Tier:** T3 for the whole move, T2 for slice 0 · **Playbook:** feature · **Status:** slice 0 merged (#187), then paused for the speed work
**Door:** two-way until the last PR, which deletes the old look

## Decided with the owner (2026-12-21)

| Question | Decision |
|---|---|
| What the blob does | Everything it does in the lab: roams, can be picked up and thrown, melts down, fetches |
| What it drags in | Lands only where it covers no text or control. No room: "no room for it. i ate it." |
| Pages outside the five screens | One extra PR restyles them behind the same flag, before the old look is removed |
| Navigation | A1's dock at both widths. "you" opens the existing account page |

From the request: one flag, off by default. Data and state logic stay; only presentation changes.
The blob never covers text or controls, and respects reduced motion. Mascot only, no stickers, and
its art stays swappable. Accessibility and map-contrast checks keep passing. The last PR removes
the old look and the flag.

## What exists

- **Quest** (`components/quest/quest-home.tsx`): `QuestScreen` holds all state (location, polling,
  actions, notices) and its markup in one component. `quest-sheet.tsx` has the sheet's drag and
  snap logic, and the check-in result.
- **Map** (`components/map/larper-os-quest-map.tsx`): already takes `phaseStyles` and
  `onMeElement`, which the lab uses for A1's palettes and the blob at your location.
  `map-contrast.test.ts` already covers A1's palettes.
- **Journal** (`components/larper-os/journal.tsx`): pure presentation; the page holds the data.
- **Onboarding** (`components/larper-os/onboarding.tsx`): state, keyboard, swipe and focus logic
  mixed with markup.
- **Auth and account** (`components/auth/`): shells around Clerk's own forms, themed by
  `clerk-appearance.ts`. `account-window.tsx` holds the account and deletion logic.
- **The lab's pet** (`app/lab/a1/pet.tsx`, 1,090 lines): assumes a 390 x 844 phone, finds what to
  avoid by the lab's class names, and avoids controls but only prefers not to cover text.

### Lab content with nothing real behind it

These don't come across. Each needs an API or data change, which this move doesn't make.

| In the lab | On the real screen |
|---|---|
| Quest headline ("hojicha soft serve…"), neighborhood | the place's name and its category |
| Place photos | no photo |
| Check-in note and the six-face picker | today's "was it open?" and "worth it?" |
| Undo after a skip | today's optional "why not today?" reasons |
| Journal entry page, tags, "all entries" | today's list, one row per quest |
| Profile (streak, neighborhoods, prompts) | the account page |
| "One unlocks each morning" deck | today's leads |

## Design

**The flag.** `NEXT_PUBLIC_A1=1`, read once in `lib/look.ts` as `export const a1: boolean`. It's
inlined at build time, so with it unset the A1 branch is never rendered. Set it for Vercel's
Preview environment to review, and for Production to turn it on; both need a redeploy, and both
are the owner's to do. Rejected: a cookie or a remote flag. Reading one makes every page
request-time under Cache Components, for a switch that flips once.

**One set of logic, two views.** Each screen's state moves into a hook, with no visual change, and
the old and new views take the same props. `useQuestScreen` comes from the speed work; the other
hooks (`useOnboarding`, `useSheetSnap`) are the first commit of their screen's PR. Rejected: A1 as a stylesheet over today's markup. The
dock, the bubbles and the windows need different elements, and the overrides would outlive the move.

```
page (data, auth)
└─ hook (state, actions)          unchanged behavior, one copy
   ├─ components/larper-os/…      today's view, deleted at the end
   └─ components/a1/…             A1's view, when `a1`
```

**Styles.** A1's tokens live on `.a1` in `components/a1/a1.css`, and nothing in it matches outside
`.a1`. Peach accent, dot background, Inter. The lab's tweaks panel stays in the lab. Its blanket
`text-transform: lowercase` doesn't come across: place names keep their capitals (DESIGN.md).

**The mascot.** `components/a1/mascot.tsx` is the only file with drawings in it, behind
`<Mascot mood size label />`. Everything else asks for a mood, never a path. A mood with no drawing
falls back to `idle`, so a first sketch can be one drawing on the 120 x 112 canvas. Body, feet and
eyes stay separate groups, because walking and looking around animate them.

**The blob stays off things.** `components/a1/clear-space.ts` is pure geometry: given the boxes on
screen, where may something of this size go, and by what path? The boxes are every control, every
map pin and every rendered line of text, found from the DOM rather than from class names.
- Its home is a gap the layout reserves, so it always has somewhere to be.
- Its speech bubble counts as part of it. With no room for the bubble, it doesn't speak.
- When a card, notice or the sheet moves over it, it leaves at once.
- While you hold it, it follows your finger over anything. When let go it walks to clear space.
- Reduced motion: it stays home, doesn't fetch, and changes face without moving.

**The blob and your location.** On the map the blob's home is where you are. Your position dot and
accuracy halo stay drawn under it, so the map is still right when it wanders off.

## Test seams

- **Slice 0's Playwright suite** (`apps/web/e2e`): the behavior contract, by role and name. Each PR
  runs it against both looks. Misses: how anything looks, and Clerk's real forms.
- **Today's unit tests:** each screen's tests run against both views. Misses: layout.
- **`clear-space.ts`:** unit tests over many random layouts. Catches: any overlap in the geometry.
- **Overlap check in the browser:** with a seeded blob, samples its box, its bubble and its
  deliveries against every text line and control while it roams. Catches: text the DOM scan missed.
- **axe:** the existing jsdom checks on both views, plus axe in the browser on A1, which adds real
  color contrast. Misses: text over the map canvas, which `map-contrast.test.ts` covers.

A name in `e2e/screens.ts` changes only when the product wording changes. One is known: with the
dock, the journal's "back to the map" becomes the dock's "quest".

## PRs

Each leaves production unchanged with the flag off, and each waits for the owner to merge
(CLAUDE.md: `apps/web`). Each adds 390 and 1280px screenshots of both looks.

**Order (owner, 2026-12-21):** 0, then the two fixes below as their own PRs (0b, 0c), then the speed
work, then PR 1. The speed work isn't part of this plan. It extracts `useQuestScreen` from
`quest-home.tsx`, and PR 1 reuses that hook instead of extracting its own. Don't start PR 1 before
the speed work has merged.

| # | PR | Blocked by | Done when |
|---|---|---|---|
| 0 | **Safety net:** the Playwright suite in CI (#187, merged) | – | green on today's UI |
| 0b | **Fix:** the first quest never loads after onboarding (below) | 0 | `test.fail()` removed, suite green |
| 0c | **Fix:** no stand-in position in a check-in (below) | 0 | denied, timed out and no GPS tested |
| – | **Speed work** (its own plan): extracts `useQuestScreen` | 0b, 0c | merged |
| 1 | **Quest and map:** flag, tokens, dock, windows, mascot; the quest card, leads, notices and state cards; A1's map palettes; the blob standing at your location | speed work | suite, axe and contrast green in both looks; JS and CSS size with the flag off compared with `main` |
| 2 | **The blob comes alive:** `clear-space.ts`, roaming, picking up, meltdowns, fetching | 1 | overlap check clean at both widths; still under reduced motion; no long tasks added while the map moves |
| 3 | **Check-in:** checked in, too far, too rough and location off as a chat with the blob, in the quest card | 1 | the check-in tests in both looks; every message still announced |
| 4 | **Journal** | 1 | journal tests in both looks |
| 5 | **Onboarding** | 1 | onboarding tests, swipe, arrow keys and focus order in both looks |
| 6 | **Auth and account:** shells, Clerk's theme, account menu, your data | 1 | baseline tests for these screens added first, on today's look; then a check on a preview with Clerk's real forms |
| 7 | **Other pages:** landing, `/quest`, privacy, terms, credits, errors, curation, toasts, manifest and share images | 1 | no page with the flag on uses `larper-os` |
| – | **Turn it on:** the owner sets the flag and redeploys, then lives with it | 2–7 | the owner says keep it |
| 8 | **Remove the old look:** its views, CSS, fonts, map palettes, wallpaper stills, the flag and the design-lab fixtures for it; rewrite DESIGN.md for A1 | turned on | no `larper-os` or flag left; suite green with one look |

The blob is its own PR because the full lab behavior is the largest and riskiest piece. PRs 3 to 7
are independent once 1 is in and can run in parallel; shared pieces (`components/a1/ui.tsx`,
`a1.css`) belong to PR 1. PR 6 touches auth, so it gets the heavier review.

## Found while building slice 0

1. **A new user's first quest never loads.** Sign in, get "Set your vibes", finish onboarding, tap
   "see today's quest": the screen stays on "loading your quest…" until a refresh. Cache Components
   keeps the home page alive behind onboarding, and `meReady` (`quest-home.tsx:165`) only ever
   resolves with the first `/me` answer, which says "not onboarded". Measured: `/me` and
   `/quests/today` both answer correctly and the quest still doesn't show. Reading the latest `/me`
   answer fixes it. **Fixed in PR 0b.**
2. **With location off, a check-in sends a stand-in position.** `quest-home.tsx:352` falls back to
   the map's position, which is then Washington Square. The person is told they're "551 m away"
   when the app doesn't know where they are, and a quest within 75 m of that spot would accept a
   check-in from anywhere. A1's location-off screen needs this to be right. **Fixed in PR 0c** (approved 2026-12-21): nothing is
   sent, and the card says it needs a location and offers "try again".

## Out of scope

API or data changes, new features from the lab's sample content, the final mascot drawing, stickers,
and turning the flag on.

## Finish condition for the move

The suite, axe and contrast checks are green with only A1 in the code. The overlap check is clean at
390 and 1280px. The owner has walked each flow on a real phone: accept, check in at a door, journal,
sign out and back in.
