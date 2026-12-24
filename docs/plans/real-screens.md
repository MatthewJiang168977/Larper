# Scrapbook, clean and retro on the real screens

**Goal:** Larper ships and pilots in the scrapbook look (#192), with the same data, rules and
accessibility as today. Clean (A1) comes second, and retro (#195) third.
**Tier:** T3 · **Playbook:** feature · **Status:** the safety net and both fixes are merged (#187, #189,
#191), and the map prototype is approved. `useQuestScreen` is merged (#211), so PR 1 can start
**Door:** two-way until the last pilot PR, which deletes Larper OS

This was the A1 plan (`a1-real-screens.md`). Stickers and captions have their own plan:
[journal-stickers.md](journal-stickers.md). The approved drawings are in
[docs/design/scrapbook](../design/scrapbook/README.md).

## Decided with the owner (2026-12-21)

| Question | Decision |
|---|---|
| First look, and the pilot look | Scrapbook |
| Second look | Clean, chosen with a switch in the profile. Its PRs come after scrapbook's |
| Third look | Retro. Not planned here |
| Landing and sign-in | Scrapbook, for the pilot. The TV front door comes with retro |
| Quest card headline | One fixed poster line per place type, with the place name right under it. See [Poster lines](#poster-lines-pr-1) |
| Settings, privacy and account pages | Simple: scrapbook colors and fonts, no collage |
| Map | Our live MapLibre map, restyled to match #192's drawn one. Real streets, not an illustration |
| Quest details | The "quest facts" label. Only rows with real data. Unverified hours never look confirmed |
| Stickers kept from a visit | Allowed. This replaces "Mascot only, no stickers" |
| Text contrast | 4.5:1 for all text, large text included. No text directly on gingham. One exception: decorative background words on the landing posters |
| Anything in #192 | Nothing is dropped without the owner's OK. The 16 parts that change are decided in [What can't ship as drawn](#what-cant-ship-as-drawn) |

## What still applies from the A1 plan

| Part | Now |
|---|---|
| State and actions in shared hooks; views only render | Applies to every look |
| One flag, off by default, read once at build time | Applies. It names a look instead of turning A1 on |
| The Playwright suite, unit tests, axe and map contrast tests | Apply. Each PR runs them on today's look and the new one |
| The quest facts label | Applies. Same rows and rules, drawn in scrapbook's fonts and colors |
| No stand-in distance with location off | Applies |
| Place names keep their capitals | Applies |
| A dock with quest, journal and you; "you" opens the account page | Applies. #192 has the same dock |
| `<Mascot mood size label />`, with all drawings in one file per look | Applies. Scrapbook's blob wears the scarf |
| The blob roams, gets thrown, melts down and fetches | Clean only. #192's blob stands still and talks |
| `clear-space.ts` and the overlap check | Clean only, with the roaming blob |
| Inter, peach accent, dot background, A1's map palettes | Clean only |
| "Mascot only, no stickers" | Replaced |
| No API or data changes | Replaced for kept stickers only |
| PR order | Replaced by the one below |

## Design

**One set of logic, one view per look.** The data shape is what each hook returns: state and actions,
with no colors, sizes or markup. `useQuestScreen` comes from the speed work's PR 3. Each later PR extracts its
own hook in its first commit, with no visual change (`useSheetSnap`, `useOnboarding`, the journal's).

```
page (data, auth)
└─ hook (state, actions)            one copy, no look in it
   ├─ components/larper-os/…        today's view, deleted after the pilot turns scrapbook on
   ├─ components/looks/scrapbook/…  the pilot
   └─ components/looks/clean/…      later; retro would be a third folder
```

A view never fetches, never decides whether something is allowed, and never rewords a safety message
such as unverified hours. A test fails if a file under `components/looks/` imports the API client.

**The flag.** `NEXT_PUBLIC_LOOK=scrapbook`, read once in `lib/look.ts`. Unset is today's look. It's fixed
at build time, so changing it needs a redeploy, which is the owner's to do. When clean arrives, the flag
sets the default look and the profile switch overrides it (see [Clean](#clean-after-the-pilot)).

**Each look loads only its own files.** Every look is behind a dynamic import with its own CSS, fonts and
art. A build check lists what each route downloads and fails if one look's files load with another.

**Collage or simple.** Two page shells share the same tokens. *Collage* has denim, gingham scraps and
stickers: quest, check-in, journal, landing, sign-in, onboarding. *Simple* has a plain milk page with
scrapbook's colors and fonts: account, settings, your data, privacy, terms, credits, errors, curation.
Clerk's forms always sit on a plain milk card, including on sign-in.

**Clerk's theme.** Clerk merges the theme on `ClerkProvider` into every form. Scrapbook's theme goes on
the forms themselves, so a second look can't leak into sign-in later.

### Poster lines (PR 1)

The quest card's big headline is one fixed line per place type. The place name sits directly under it. The
types and the first-match order are the ones in [journal-stickers.md](journal-stickers.md#sticker-types).
Its [extras](journal-stickers.md#extras) have no line, because no place ever gets one.

| Type | Line |
|---|---|
| `photo` | no retakes |
| `ice-cream` | get the flavor you'd never pick |
| `dumpling` | order six. then six more. |
| `noodles` | no talking until the bowl's empty |
| `fish` | point at something and commit |
| `deli` | get what the person ahead of you got |
| `pizza` | eat it standing up |
| `taco` | its never just taco tuesday |
| `pastry` | get one for now and one for later |
| `boba` | full sugar. don't flinch. |
| `tea` | order the thing you can't pronounce |
| `music` | find a song you've never heard |
| `disco` | go before you feel ready |
| `ticket` | go in knowing nothing |
| `game` | lose once. demand a rematch. |
| `sport` | be bad at something for an hour |
| `book` | judge one by its cover |
| `art` | pick the one you'd steal. don't. |
| `animal` | pick a favorite. don't tell the others. |
| `water` | watch one boat until it's gone |
| `plant` | find the weirdest leaf |
| `mystic` | ask something you already know |
| `bath` | go in loud. come out quiet. |
| `find` | rescue the thing nobody else wants |
| `landmark` | find the oldest date on the walls |
| `grocery` | buy it for the packaging |
| `drink` | take the corner seat. watch the room. |
| `coffee` | sit by the window. invent backstories. |
| `plate` | skip the thing you always get |
| `star` | lets go larp |

- **The wording is the owner's.** Copy the lines exactly, spelling and punctuation included.
- **It's a dare, not a requirement.** The line never affects check-in, picks or "why this place", and never
  claims a fact about the place.
- **One reviewed file** holds all 30 lines, with no database table. A test fails if a place type has no line, or
  if an extra has one.
- **Screen readers** get the place name as the main heading, then the line. So the name comes first in the
  page's code, and CSS puts the line above it.
- **A curator's note** goes under "why this place", where it already shows today. It's never the headline.
- **The type comes from the place's tags**, which the web app already receives. The sticker API uses the
  same table, and a test fails if the two disagree, so the poster and the sticker a check-in gives always match.
- **Other looks:** clean shows the same line, smaller, under the place name. Retro uses it as its headline.

### "not today" (PR 1)

- "not today" opens "why not?" and **sends nothing**. "wait, show me again" goes back.
- The skip and its reason are sent only when a reason is picked.
- Closing the app at "why not?" leaves the quest as it was.
- If the skip goes through but the reason doesn't, the card says so and offers to send the reason again.

**Open question: this needs a small API change for a quest you haven't accepted yet.** The decision was "no
API change", and that works once a quest is accepted. #192 shows "not today" before that, and there the API
(`transitions.ts`, `giveReason`) only takes a plain skip. It refuses the reason, and it counts every
skip as a dislike, even "too far".
- **Recommended:** let the API's existing "not today" action work on a quest that's only been offered. It's
  one line in `transitions.ts` plus tests, with no migration.
- **Without it:** before accepting, picking any reason sends a plain skip. The reason is lost, and the pick
  counts as a dislike.

### Quest facts (PR 1)

Laid out like a nutrition label: a 2px ink frame, a large "quest facts" heading, one thick rule, then a
row per fact with the name on the left, the value in bold on the right and a hairline between. The layout
is `.facts` in [`style.css`](../design/scrapbook/src/style.css). The heading is Dela Gothic One and the rows
are Zen Maru Gothic. It's a `<dl>`, and long values wrap (#192's don't).

| Row | Value | Left out when |
|---|---|---|
| walk | "about 6 min · 514 m, estimated" | the position is the stand-in spot (the demo account keeps it: that spot is its position) |
| kind | the category | it's empty |
| hours | "open now · closes 9 pm" or "closed now · opens tomorrow 9 am" | hours are unverified, or known but today's state is `unknown` |
| today | today's regular hours, or "closed today" | the hours row is left out, or there are none to show |
| kitchen, bar | today's hours for each | the hours row is left out, or there are none to show |

#192's sample rows ("tea spots you saved this month", "times you've been to flushing") have no data
behind them. Its "serves 1, or bring someone" line isn't a claim, so scrapbook keeps it.
No row ever says "unknown", "n/a" or a dash. With no rows at all, there's no label.

*Hours.* `readHours` stays the only way in, and only a known open or closed state gets a row.
- **Unverified:** no hours row. Today's line, "hours unverified, check before you go", sits directly
  under the label in plain text, with "check hours" beside it. Leaving the row out must not lose
  the warning.
- **State unknown:** also no hours rows. "hours may differ today, check before you go" and the
  regular hours go under the label.
- **Older than 180 days:** "may be out of date" is inside the hours row, next to the value.
- **Source and age** stay under the label, with the links OpenStreetMap's license asks for.
- **"confirmed open by 5 people"** stays a line under the label, never a row. With unverified hours
  the warning comes first: people found it open once, which isn't the same as knowing its hours.
- No tick, badge or green on any of it.

*Why this place.* Its own block under the label with a visible heading, not label rows: they're
sentences, and squeezed into a value column they'd be hard to read. Body-size ink text, left-aligned,
one line per reason. The words come from `whyLines` unchanged, which already drops claims the data
doesn't support. No reasons: no heading either. Tags and links follow it as today.

*Known gap.* With location off, the quest card and the leads also show a distance measured from the
stand-in spot. PR 1 leaves it out there too in the new view, so the card can't contradict the label.

### The map

This is the riskiest part, so it starts as a small prototype before any screen is built.

#192's map is a drawing: white blocks edged in ballpoint, hatched and pale blue buildings, a pond with
fish, trees and handwritten street names. The live map draws real vector tiles, so each part needs a
MapLibre equivalent:

| Drawn in #192 | On the live map |
|---|---|
| White blocks with ballpoint edges, pale streets | White land, streets in the ground color, and a ballpoint line down each side of the street (today's "casing" layer) |
| Some buildings hatched, some blue | A baked hatch tile as a fill pattern on some buildings, chosen so a building never changes as you pan |
| Water with waves and fish, parks with trees | Baked, repeating tiles as fill patterns. Fish are rare enough that repeats aren't obvious |
| Handwritten street names | Darumadrop One, turned into map font files that we host. The tile service only has Noto (checked: it answers 404 for Darumadrop) |
| Red dot, blob and place sticker | HTML markers, as today's pins are |

**The prototype** is one page in `/lab`, not used by the app. It has a phone-size map with the day
palette, over four real places: Flushing by the creek, the East Village, Central Park's edge and the Financial District.
It has to answer:

1. Does it read as #192's map, side by side? The owner decides.
2. Does it move as smoothly as today's map on a real iPhone and a mid-range Android?
3. Do street names stay readable over the hatching, on water and on parks?
4. Do the patterns hold still and look right while zooming, and in 3D?
5. Can the other four times of day work with the same tiles?
6. Are the fish rare enough that nobody spots the repeat on a wide stretch of water?

**Results** (prototype at `/lab/map`, 2026-12-21. The owner approved the 2D look, the single,
spaced-out fish, paper buildings without ink edges in 3D, and opening in 2D with 3D as a button;
[screenshots](../screenshots/map-prototype-2026-12/)):

| # | Answer |
|---|---|
| 1 | Yes, the owner approved it. Midtown and the Financial District were too busy, so a building mapped in many parts is now drawn as one plain white shape in 2D |
| 2 | **On one iPhone in 2D, yes.** Chrome, Financial District, day: today's, flat and drawn all held 60 fps with 0.0% slow frames, and worst frames of 20, 19 and 20 ms. **Untested:** the Financial District in 3D, Safari, and any Android |
| 3 | Yes, because of their halo. Without it, ballpoint is 2.4:1 on a hatch line and 3.4:1 on a tree, so the halo has to stay and the contrast test has to count it |
| 4 | Still while panning. While zooming, a tile grows to twice its size and snaps back at each whole zoom level, so **mixed mode** fades hatching, trees and waves out over 150 ms when a zoom starts and back in when it ends (at once with reduced motion). Wobbly edges still shift about 1 px at whole zooms |
| 5 | Dawn, golden hour and dusk use day's tiles. Night needs its own pale set |
| 6 | Not as a repeating tile: the rows show on wide water, and shores cut fish in half. One fish per map tile of water, placed by MapLibre, fixes both. Small water it would overflow is skipped. Trees are still cut at park edges: fixing that means placing each tree ourselves |

**3D** is always flat colors: solid buildings with near-white paper roofs and pale blue walls, at all five
times of day. At night the roofs are pale denim, since white ones would glare. MapLibre shades a building by
multiplying one color, which turned all-paper buildings gray, so walls are one layer and roofs a second one
laid on top. Both are fully opaque: MapLibre draws a see-through layer twice, and inner walls show through it.

Graphics chip time per frame, median ms, on a laptop (Intel Iris Xe, 390 x 844 at 3x, 10 rounds, noisy):

| | Today | One paper layer | Walls and roofs (now) |
|---|---|---|---|
| Financial District, pan / pinch | 5.4 / 5.7 | 6.7 / 5.9 | 7.0 / 6.8 |
| Midtown, pan / pinch | 5.3 / 5.4 | 5.8 / 5.7 | 6.2 / 6.6 |

3D on a phone still needs a test.

**Later, maybe: ink edges in 3D, for nearby buildings only.** Walls that line up still blend, and MapLibre
can't outline 3D buildings. A small custom WebGL layer can draw roof outlines and corners. In a test, inking
every building added 0.2 to 1.1 ms a frame, took 28 to 84 ms to build, and got too dense far away. Nearby
buildings only would cut all three. [What it looked like](../screenshots/map-prototype-2026-12/3d-ink-probe.webp).

Scrapbook opens in 2D (decision 9). For PR 1: today's map component starts in 3D and its
unit tests expect that, so the starting view has to depend on the look. The 2D/3D choice resets on each visit.
The button should show and hide layers, not reload the style as the prototype does.

Two more things for PR 1: MapLibre 6.14 draws a web font itself (`font-faces`), so there are no map font files
to convert. And wobbly street edges work as a thin patterned line down each side of the street.

If the patterns are too slow or too busy, the fallback is #192's colors and lettering with flat fills.
That drops part of #192, so it needs the owner's OK. **The owner approved the
prototype, and `useQuestScreen` is merged (#211), so PR 1 can start.**

The position dot and accuracy halo stay under the blob, so the map stays right. OpenStreetMap's credit
stays visible.

**As built (PR 1b):** `components/looks/scrapbook/map-style.ts` holds one style with every view's layers, and
the 3D button only shows and hides them. `map-style.test.ts` checks names against every flat color they cross
and against their halo, which is what carries them over the drawn tiles. The palette changes with the time of
day in one step, not little by little: on the way to night a street's ink and its ground would pass through
the same color. Today's quest is its sticker, and the backups are numbered as in the card's list. A phone that
draws under 25 frames a second while the map is being moved gets the flat colors until the page is reloaded.
Not 30: that is what a phone in low-power mode draws at when nothing is wrong.

### Speed

The targets are the speed work's, measured with its script on a phone-size screen with a 4x slower CPU.
Sign-in, location and API time aren't included.

| | Target | Before (commit 8935371) |
|---|---|---|
| First visit, slow connection | under 1.8 s | about 2.9 s |
| Reopening | under 0.3 s | about 1.0 s |
| A tap responds | under 50 ms | no number recorded |

These are goals, not results. The first two need the early card, a small script that draws the card before React
starts. It has to match the real card, so it's built once, against scrapbook's, after PR 1
([the speed plan](quest-speed.md#prs), PRs 6 to 8). **Until then a scrapbook PR has to be no slower than today's
look**, measured **with the look on**, and shows before and after numbers. The targets have to be met before the
pilot starts.

- **The card never waits for art or the map.** Its text shows first, in a fallback font if needed. The
  poster, sticker and scraps have fixed sizes, so nothing jumps when they arrive.
- **Baked images only.** No live SVG filters, in the page or inside a background image. #192's denim still
  has one in its texture, so that gets baked too. It looks the same.
- **Art loads when it's needed.** In #192 one sticker is 13 to 48 KB and the largest background is 156 KB.
  The slow connection carries about 200 KB a second, so a screen loads only the stickers it shows, and
  the journal's background never loads on the quest screen.
- **Fonts:** the prototype's four font files are about 62 KB, for basic English letters only. Real place
  names need accents, so the fonts load in slices, and a name in another script falls back to the
  system font.

### Contrast

Calculated from #192's colors, except denim, which was measured from rendered pixels:

| Text | On | Contrast |
|---|---|---|
| ink, quiet ink | milk | 15.0, 7.5 |
| white | cherry, ballpoint | 6.5, 6.9 |
| ink | mango, frog, sky | 8.3, 7.7, 10.5 |
| milk | denim, at its lightest pixel | 6.2 |
| pale blue body text | denim, at its lightest pixel | 5.5 |
| ballpoint street names | ground, park, pale building | 5.8, 5.0, 4.6 |
| **ballpoint** | **map water** | **3.1, fails** |

- Names on water use ink instead (7.1), as #192's "flushing creek" already does.
- Text that would land on gingham gets a milk label or card behind it, as #192's captions do.
- axe can't judge text over images. A browser test takes a screenshot, samples the pixels behind each
  line of text, and fails under 4.5:1. A second check fails if text sits on gingham with no label.
- **The one exception** (owner, 2026-12-21) is decorative background words, such as "swirl" on the landing
  posters. They're baked into the art, hidden from screen readers, and never the only place something is
  said.

## What can't ship as drawn

**Decided by the owner on 2026-12-21.** Anything else in #192 that turns out not to ship as drawn needs its
own OK.

| # | In #192 | Why it can't | Decision |
|---|---|---|---|
| 1 | A written headline per quest ("find the counter under the escalator") | We have no such text. Some places have a curator's one-line note | A fixed [poster line](#poster-lines-pr-1) for the place type, with the place name right under it. A curator's note goes under "why this place" |
| 2 | A neighborhood after the category ("flushing") | We store no neighborhood names | The category alone |
| 3 | Facts rows for saved spots and past visits | No data | Leave the rows out. Keep "serves 1, or bring someone" |
| 4 | Art made for the exact place | One item per kind of place is the rule | That kind's sticker, or the star. People can swap to an [extra](journal-stickers.md#extras) |
| 5 | A route drawn along the streets | Larper has no routing. A straight line would cut through buildings, and a routing service would get people's locations | No route line. "Directions" opens a maps app, as today |
| 6 | The blob walking the route, and a wavy line showing progress | Both need a route | The blob stands at your real position. The wavy line shows how much closer you are than when you accepted, for that visit only, and nothing is saved. **It's hidden** when location is off or too rough, or there's no starting distance. It never shows a stand-in distance and never changes the check-in rule |
| 7 | Wobbly hand-drawn lines | Map tiles are exact shapes and can't be redrawn by hand | Texture and lettering carry the feel. The prototype tests a wobbly line pattern |
| 8 | Fish, ripples and trees placed by hand | There's no artist per lake | Repeating tiles, with fish rare enough that repeats aren't obvious |
| 9 | A flat map, turned 14° | The live map opens tilted in 3D, lined up with the street grid | Scrapbook opens flat, lined up with the grid. The 3D button stays |
| 10 | "been there" and "busy" when you say no | The API has four reasons: not my thing, too far, not today, closed | Those four. "Been there" would need an API change |
| 11 | "wait, show me again" after "not today" | Once a skip is sent, the quest can't come back | **Keep it.** Nothing is sent until a reason is picked, so there's nothing to undo. See ["not today"](#not-today-pr-1) for the rules and one open question |
| 12 | "next one's tomorrow" after saying no | Not true: the first lead moves up | "noted. here's another one." With no leads left: "noted. that's all for today." |
| 13 | Big background words on the landing posters ("swirl", "flash", "steam") | They're about 1.3:1, and the rule is 4.5:1 for all text | Approved exception, for decorative background words only: baked into the art, hidden from screen readers, never the only place something is said |
| 14 | "get today's quest" on the landing page | Signed-out visitors have no quest | The same button style with today's real actions: try the demo or sign up, and sign in |
| 15 | A clock in the header | Phones already show one | Leave it out |
| 16 | Big stickers with space around them | #192 shows six. A full month has up to 31, which would bury each other at that size | Same size up to about 12, then smaller as the month fills. The list always shows everything |

**Not drawn in #192, so each needs designing in its style:** leads, loading and error cards, location off,
the hours warning, "was it open?" and "worth it?", done for today, the demo notice, onboarding, the shared
`/quest` page, screens wider than a phone (except the landing page), and the map at dawn, golden hour,
dusk and night. Each PR shows its own to the owner in screenshots before it's ready to merge.

## Test seams

- **Slice 0's Playwright suite** (`apps/web/e2e`): the behavior contract, by role and name. Each PR runs it
  on both looks. Misses: how anything looks, and Clerk's real forms.
- **Today's unit tests:** each screen's tests run against both views. Misses: layout.
- **Poster lines:** every place type has a line and no extra does, the lines match the table above word for word, and the place name
  is the main heading.
- **"not today":** nothing is sent on opening "why not?", going back or closing the page. Each reason sends the
  skip, then the reason.
- **The wavy line:** hidden with location off, too rough, or no starting distance.
- **Quest facts:** every row, present and left out, and each hours case above (unverified, unknown, open,
  closed, over 180 days, confirmed by people but unverified). One browser test each with location on and
  off, and with long values at 390px and 200% text.
- **Contrast:** the pixel and gingham checks above, axe in the browser, and `map-contrast.test.ts`.
- **Speed:** the speed work's script, with the look on. It isn't part of CI, because shared machines give
  unreliable timings.
- **Loading:** the build check that no look downloads another's files, and a check that no live SVG filter
  ships.
- **Reduced motion:** no tilt, slap or pop, and everything still works.

A name in `e2e/screens.ts` changes only when the product wording changes. One is known: with the dock, the
journal's "back to the map" becomes the dock's "quest".

## PRs

Each leaves production unchanged with the flag off, and waits for the owner to merge (CLAUDE.md:
`apps/web`). Each adds 390 and 1280px screenshots of both looks, and a side-by-side with #192.

**Order (owner, 2026-12-22).** Scrapbook's PR 1 starts as soon as `useQuestScreen` is merged. The rest of the
speed work carries on beside it, in the hook and shared code. The early card comes after scrapbook's quest card.

| # | PR | Blocked by | Done when |
|---|---|---|---|
| 0 | **Safety net** and the two fixes below (#187, #189, #191, merged) | – | done |
| H | **`useQuestScreen`** ([speed plan](quest-speed.md#prs), PR 3) | – | merged, nothing visible changed |
| – | **Speed work, now:** less to load, taps, the saved quest (its PRs 2, 4 and 5) | – | merged |
| E | **Speed work, after scrapbook's card:** the early card, and a service worker if still needed (its PRs 6 to 8) | 1 | speed targets met with the look on |
| P | **Map prototype** in `/lab` | – | the six questions answered, and the owner approves it |
| 1 | **Quest and map:** the flag, tokens, fonts, baked art, dock, both page shells; the quest card with its poster line and facts label, "not today", leads, notices and state cards; the live map | H, P | facts, poster line and "not today" tests pass; suite, axe and contrast green with the look on, and no slower than today's look; download size with the flag off compared with `main` |
| S | **Kept stickers, database and API** ([its plan](journal-stickers.md)) | – | export, delete and ownership tests pass |
| 2 | **Check-in and journal:** checked in, too far, too rough, location off; the sticker, caption, month page and list | 1, S | check-in and journal tests in both looks; every message still announced; the sticker plan's finish condition |
| 3 | **Landing and sign-in:** landing, sign-in, sign-up and Clerk's theme | 1 | baseline tests for these pages added first, on today's look; Clerk's real forms checked on a preview |
| 4 | **Everything else:** onboarding, `/quest` and share images as collage; account, settings, your data, privacy, terms, credits, errors, curation, toasts and manifest as simple pages | 1 | with the flag on, no page uses `larper-os` |
| – | **Turn it on:** the owner sets the flag and redeploys | 2, 3, 4, E and [the pilot list](#before-the-pilot-starts) | the owner says keep it |
| 5 | **Remove Larper OS:** its views, CSS, map palettes, wallpaper and fixtures; rewrite DESIGN.md for scrapbook | turned on and kept | no `larper-os` left; suite green |

PRs 2, 3 and 4 can run in parallel once 1 is in. PR 3 and the account part of PR 4 touch auth, and S has a
migration, so those get the heavier review.

## Clean, after the pilot

These are separate PRs, starting once scrapbook is on and kept. The approved design is `/lab/a1`, and it
stays in the lab until then.

| # | PR | Done when |
|---|---|---|
| C1 | **The switch, and clean's quest and map:** tokens, windows, still blob, A1's map palettes | switching needs no reload of data; only the chosen look downloads |
| C2 | **The blob comes alive:** `clear-space.ts`, roaming, picking up, meltdowns, fetching | overlap check clean at 390 and 1280px; still under reduced motion; no long tasks added while the map moves |
| C3 | **Check-in and journal**, with the same stickers as scrapbook | the same tests in both looks |
| C4 | **Everything else:** onboarding, and clean's colors on the simple pages | no scrapbook art loads in clean |

- **The switch** is in the profile, or on the account page if the profile page isn't out yet.
  Recommended: save the choice on the device, so it's known before the first screen draws and needs no
  database change. The cost is choosing again on a second device. Rejected: a cookie the server reads,
  because it would make every page render on request.
- **Landing and sign-in stay scrapbook** when clean arrives, because a signed-out visitor has no profile.
  Retro brings its own TV front door later.
- **The poster line** shows smaller, under the place name.
- **The blob's rules in clean:** it never covers text or controls, and every control, pin and line of text
  counts as an obstacle, found from the page itself. Its speech bubble counts as part of it. It leaves at
  once when a card moves over it. While held it follows your finger, then walks to clear space. With no
  room for something it fetched: "no room for it. i ate it." With reduced motion it stays home and only
  changes face.
- **Lab content with nothing real behind it still doesn't come across:** place photos, the six-face
  picker, tags on entries and the "one unlocks each morning" deck. Captions now do.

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

Retro on the real screens, including its TV front door. Drawing your own sticker (after the pilot). Any API
or data change beyond kept stickers. Turning the flag on.

## Before the pilot starts

**Decided by the owner**
- [x] Every row in [What can't ship as drawn](#what-cant-ship-as-drawn) has an answer (2026-12-21).
- [ ] The open question under ["not today"](#not-today-pr-1) has an answer.
- [x] The map prototype is approved.
- [ ] The states #192 doesn't draw are approved from screenshots.
- [ ] Pop-up shops: 38 listings named "pop-up" can still be offered, and many are probably gone.
  Filter them, check them by hand, or leave them
  ([events plan](quest-repeats-and-events.md)).

**Built and merged, with CI green**
- [ ] The speed work, early card included.
- [ ] PRs 1 to 4, and the kept stickers database and API.
- [ ] The new stickers: tea, boba, coffee, pastry and pizza.
- [ ] The 12 extras, offered under "swap sticker".

**Proven**
- [ ] Speed targets met with scrapbook on: under 1.8 s, under 0.3 s and under 50 ms.
- [ ] All text is 4.5:1 or better, none sits directly on gingham, and the map passes at all five times of day.
- [ ] No live SVG filters, and no other look's files download.
- [ ] Export contains stickers and captions, and both deletes remove them. The privacy page says so.
- [ ] Two demo visitors in a row: the second sees nothing the first wrote or moved.
- [ ] The whole flow works by keyboard and with a screen reader, including placing a sticker.
- [ ] Clerk's real sign-up, sign-in, wrong password, code and Google flows work in the new look.

**On real phones** (an iPhone in Safari and a mid-range Android in Chrome)
- [ ] The owner walks to a real place: accept, check in at the door, stick, caption, reload, sign out and in.
- [ ] The map and the drag feel smooth, and the page is readable in sunlight and at night.

**Live** (each step proposed and approved separately, per CLAUDE.md)
- [ ] The stickers migration and API are deployed before the flag goes on, and checked on production.
- [ ] A backup taken after the migration restores with stickers in it.
- [ ] The uptime check and backup alerts are on, or the owner accepts running without them
  ([ready-for-users.md](../runbooks/ready-for-users.md)).
- [ ] The way back is known: unset the flag and redeploy. Kept stickers stay in the database, unseen.
- [ ] The flag is on in production, and the owner has used it for a few days before inviting anyone.
