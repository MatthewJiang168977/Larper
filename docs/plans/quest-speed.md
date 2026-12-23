# Quest screen speed

Status: approved (2026-12-22). PR 1 is merged (#209). PR 3 is merged (#211). PR 2 is open, then 4, then 5. PRs 6 to 8 wait for
scrapbook's quest card. This is the "speed
work" that [real-screens.md](real-screens.md) puts before any scrapbook screen.

## Short version

- **First visit on a slow connection can meet the target.** A prototype shows the card in 0.97 s. Today
  it takes 4.5 s, and the target is 1.8 s.
- **Reopening gets much faster but misses 0.3 s.** The prototype takes 0.48 s on a good connection and
  0.65 s on a slow one. Getting under 0.3 s probably needs a service worker, which is the last PR and
  hasn't been tried.
- **The buttons work sooner than today** on reopening and on a slow first visit, as long as React starts from
  the saved quest ("handover" below). On a good first visit the rerun was too noisy to say.
- **Taps are not solved by the prototype.** Right after the card appears, handover's taps are slower than
  today's. That gets its own PR, which treats looking pressed and doing the action separately.

## Numbers

One full rerun, 2026-12-21 23:39 to 2026-12-22 00:03: 8 undisturbed runs per case, builds taking turns in
every order, 24 disturbed runs left out. Phone-size screen, 4x slower CPU. Good is 10 Mbps with 40 ms
latency, slow is 1.6 Mbps with 150 ms. Each cell is the median, then the range, in seconds.

- **Current:** `main` at 40c2d3e.
- **Early:** less JS, no font preloads, and a small script that draws the card before React starts.
- **Handover:** early, plus React starts from the saved quest instead of waiting for the API.

| Card shows | Current | Early | Handover | Target |
|---|---|---|---|---|
| First visit, slow | 4.52 (4.28–4.59) | 0.96 (0.82–1.23) | 0.97 (0.92–1.13) | **1.8** |
| First visit, good | 3.41 (2.09–5.05) | 2.10 (1.05–2.42) | 2.08 (1.03–3.54) | – |
| Reopening, slow | 1.80 (1.28–2.19) | 0.69 (0.55–0.81) | 0.65 (0.50–0.79) | **0.3** |
| Reopening, good | 1.21 (0.90–1.52) | 0.50 (0.41–1.02) | 0.48 (0.42–0.57) | **0.3** |

| Buttons work | Current | Early | Handover |
|---|---|---|---|
| First visit, slow | 4.52 (4.28–4.59) | 2.99 (2.77–3.10) | 2.94 (2.83–3.22) |
| First visit, good | 3.41 (2.09–5.05) | 3.77 (1.87–5.54) | 3.50 (1.90–5.85) |
| Reopening, slow | 1.80 (1.28–2.19) | 1.86 (1.53–2.19) | 1.42 (1.03–1.84) |
| Reopening, good | 1.21 (0.90–1.52) | **1.62** (1.23–2.41) | **0.94** (0.87–1.20) |

| Tap to next frame, ms (target 50) | Current | Early | Handover |
|---|---|---|---|
| Details, as soon as it works | 144 (48–760) | 544 (32–928) | 456 (40–920) |
| Accept, as soon as it works | 88 (56–680) | 120 (48–672) | 344 (88–672) |
| Skip, as soon as it works | 72 (56–256) | 72 (56–512) | 224 (48–328) |
| Details, 3 s later | 72 (56–88) | 48 (32–64) | 56 (40–104) |
| Accept, 3 s later | 64 (40–104) | 48 (40–104) | 48 (40–64) |
| Skip, 3 s later | 56 (40–96) | 56 (40–104) | 56 (32–96) |

These times run from the finger lifting to the next frame. They don't show when the button first looks
pressed, or when the action is sent. PR 4 adds both.

JS loaded before React's card on a first visit: 336 KB today, 242 KB in both prototypes.

**How far to trust these**

- The first case, "first visit, good", ran while the machine was still busy. Its wide ranges make it the
  weakest row, and it can't show whether the buttons there got faster or slower.
- Slow first visit is the most solid: the current and prototype ranges are far apart.
- Sign-in, location, API time and Clerk's own script aren't included, so real visits are slower.
- The prototypes are best cases. They stub out the animation library, load Sentry 8 seconds late, and
  draw a simplified card.
- The baseline in the brief says 2.9 s for a slow first visit. I measure 4.5 s and couldn't reproduce
  2.9 s. The earlier method measured `/design-lab/quest` rather than `/`, which may be why.

## Why the earlier tests failed

- **Three tests failed on my own "is this machine quiet?" check, not on the app.** It compared each speed
  reading with the fastest one ever seen, so one lucky reading made normal speed look too slow. After 5
  minutes it gave up with "This machine is too busy to measure on." When I replayed the rule, only 25% of
  readings passed in one minute and 61% in the next.
- **The next test went silent, and I can't prove which of two causes it was.** The same check could wait
  almost 5 minutes before every visit and print nothing. Separately, closing Chrome while the map was
  drawing took up to 40 seconds with no limit. The same test passed when rerun with step-by-step output.
- **Fixed in the benchmark:** it prints every run, saves each one as it happens, limits every wait, drops
  disturbed runs instead of giving up, and stops at a time limit. The full rerun passed all 10 tests.
- **Known limit:** a machine that is slow the whole time still looks calm. The benchmark records its speed
  readings so two runs can be compared.

## Why reopening was slower with the cuts

**Cause found, and offset in PR 2 (2026-12-22).** React sends the home page in two parts: the static shell, then what
depends on who's asking. If the shell paints before the second part arrives, React holds the second part back
for 300 ms.

Preloading fonts happened to delay the first paint just enough for both parts to arrive together. Without the
preloads the shell painted about 100 ms sooner, React held the rest back, and `/me` started about 300 ms later.

| Build, reopening (median of 10) | Good | Slow |
|---|---|---|
| `main` | 1.30 s | 1.23 s |
| Font preloads dropped, nothing else | 1.51 s | 1.48 s |
| All the cuts | 1.37 s | 1.41 s |

**The fix:** the browser is told to wait with its first paint until the second part is there, for half a second
at most (`rel="expect"`, in `app/page.tsx`). This makes up for the slowdown; it doesn't make reopening faster
than `main`. On a quiet machine, 16 runs each, none left out, slow connection:

| Build | Card shows (middle half of the runs) |
|---|---|
| `main` | 1.27 s (1.15–1.38) |
| All the cuts, no fix | 1.44 s (1.39–1.51) |
| All the cuts, with the fix (PR 2) | 1.28 s (1.18–1.32) |

It doesn't remove the hold: about half the visits still get it, on `main` too, because the browser can paint
between the end of the second part and React's script that shows it. The early card gets around that, since it
doesn't wait for React. Two other runs disagreed with each other (PR 2 faster in one, 0.3 s slower in a noisier
one), so read this as "no slower", not as a gain. In a browser without `rel="expect"` reopening stays slower.

## What handover does

1. The page's HTML arrives with a small script. It reads the saved quest and draws the card at once. React,
   Clerk and the map aren't needed.
2. React starts and builds the real card from the same saved quest, without waiting for location, `/me` or
   the API. It replaces the drawn card in one frame. The two must look the same, so nothing moves.
3. The buttons work from here. A tap still needs Clerk's token to reach the API, so it shows as pressed
   straight away and is sent once the token is ready.
4. Location, `/me` and `/quests/today` load in the background, and the card updates if anything changed.
   Distance appears once location is known, in space already kept for it.

**On a first visit nothing is saved**, so the script asks the API itself, then draws the card. React reuses
those answers rather than asking twice. The script only does this when:

- there is a signed-in session cookie that hasn't expired;
- location is already allowed, so it never triggers the permission prompt;
- `/me` says the account is onboarded and isn't the demo account.

Otherwise the page loads as it does today. So a person's very first visit, with the location prompt, gains
only from the smaller download.

**The map** starts only after the card, or an error or empty message, is on screen. Today it also starts
after 3 seconds without one. That timer goes away.

## Taps

A tap has two parts, built and measured separately.

### The button looks pressed right away

- **While the finger is down,** CSS `:active` draws the pressed look. It needs no React. Safari on iPhone may
  need an empty touch listener on the page for `:active` to work, so that gets checked on a real phone.
- **After the finger lifts,** `:active` ends. Until React takes over, the small script keeps the look by
  setting one attribute on the button, and the same CSS styles it.
- **CSS still needs the browser's main thread to draw.** If a long piece of JS is running, the pressed look
  waits for it. So PR 4 also has to break up or delay the long work right after the card, such as the map.

### The action happens exactly once

The API already protects the data: an action only changes a quest in the right state, and the change and its
event are saved together. A second "accept" gets a 409 and records nothing. The app has to do the rest:

- **Before React is ready,** the drawn card remembers one tap: the quest's ID and the button. It shows as
  pressed, and later taps are ignored. It's kept in memory only, so a reload forgets it.
- **React takes that tap once,** removing it in the same step, and sends it through the normal action code.
- **The card never swaps under a finger.** If a finger is down, the swap waits for it to lift.
- **One action at a time.** A lock is set the moment a tap lands, before the screen redraws, so a double tap
  sends one request.
- **The tap belongs to the quest that was on screen.** If the refresh brings a different quest or status, the
  tap is dropped and the card says the quest changed. It's never applied to the new one.
- **No automatic resend.** If the answer is lost, the app reloads today's quest to see what happened. A 409
  where the quest is already in the wanted state counts as done.
- **Check-in isn't available on the drawn card.** It needs a fresh location, so it waits for React.

Tests: tap before React, double tap, tap during the swap, tap on a saved quest that has since changed, a lost
answer, and a 409. Each checks how many requests reached the mock API.

### What gets measured

| Measure | From | To | Target |
|---|---|---|---|
| Looks pressed | finger down | the first frame showing the pressed look | under 50 ms, early and 3 s later |
| Action sent | finger lifts | the request leaves, once React and the token are ready | no later than today; reported, no fixed target yet |
| Action count | – | requests that reach the mock API per tap | exactly 1 |

The benchmark has none of these yet. PR 4 adds them and measures `main` first, so there is a real "before".
PR 6 repeats them on the drawn card, before React is ready.

## Today's quest, saved on the phone

**Saved** in `localStorage`, one entry: the user ID, the New York day, when it was saved, the quest's ID and
status, the day it was accepted, and the place's ID, name, category, tags and map position, plus the "liked" and "indie" reasons.

**Never saved:**

- the person's location or its accuracy;
- distance or walk time, because several distances together can show where someone was;
- how many similar places are "nearby", the areas being surveyed, and the other leads, which also hint at it;
- hours and "was it open?" counts, which go out of date.

The place itself still suggests the part of the city someone was in. The privacy page will say so.

**Shown only if** the saved user matches the signed-in session cookie and the quest's time isn't up. Never for
the demo account or a `?at=` link.

**When its time is up** (New York time, so clock changes move it too):

| Saved quest | Good until | At 1 am |
|---|---|---|
| Offered | midnight | cleared |
| Completed | midnight | cleared |
| Accepted | 4 am on the day after it was accepted | **still shown** |

The accepted rule is the server's (`ACCEPTED_EXPIRES_AT_HOUR` in `quests.service.ts`), and it counts from the day
the quest was *accepted*. One accepted at 11 pm on Monday ends at 4 am on Tuesday. One accepted at 1 am on
Tuesday ends at 4 am on Wednesday. So the phone saves the day it was accepted. If it was accepted on another
device, the phone only knows the day it was offered and uses that: at worst it clears early and loads as it does
today, and it never outlives the server's.

**Cleared when:**

| When | Where |
|---|---|
| Sign-out, from any menu or another tab | the existing watcher for account changes, and any signed-out page load |
| A different user signs in | the same watcher, plus the user check before showing |
| History deleted | after the API confirms |
| Account deleted | after the API confirms, or says the account is already gone |
| Its time is up (midnight, or 4 am if accepted) | on load, on returning to the tab, and at that moment while open |
| The API says the session or account is invalid | on that answer |

Clearing also leaves a time mark, so an answer already on its way can't save the old quest again. An expired
session cookie can't prove who is there, so the card then waits for sign-in.

If storage is full, blocked or damaged, the page works as it does today. Every row in the table gets a
browser test, along with the "already on its way" case and a check that no location or distance is saved. The
time rule is tested at 1 am for an offered, a completed and an accepted quest, and for one accepted after midnight.

**Privacy page and "your data":** add a line like "today's quest is kept in this browser so it opens faster.
It doesn't include your location, but the place can suggest the area you were in. It's removed when you sign
out, delete your data, or the quest's time is up." **The owner sees the wording before PR 5 merges.**

## PRs

All of them touch `apps/web`, so all wait for the owner to merge. Each one shows before and after numbers from
the saved benchmark, keeps the Playwright suite green, and changes nothing visible unless noted.

| # | PR | Done when |
|---|---|---|
| 1 | **This plan and the benchmark.** No app changes | The benchmark runs on current `main` |
| 2 | **Load less first, with a JS size limit.** A browser test adds up the JS loaded before the card, in the existing CI browser job. It compares sizes, not times, so busy CI machines don't matter. Then stop preloading about 230 KB of fonts, load Sentry after the card, and move the sheet without the animation library | About 250 KB before the card (357 before, counted the same way), and the limit just above it; early errors still reach Sentry; reopening no slower; dragging and the stamp unchanged |
| 3 | **`useQuestScreen`.** One hook owns the screen's state and actions, and gives every look the same data and words. Views only draw. Layout stays in each view: sizes, what covers the map, focus, animation | A pure move: same tests, same screenshots. **Scrapbook's first screen can start once it's merged** |
| 4 | **Taps.** The pressed look in CSS, the three tap measures, one action at a time, the 409 and lost-answer rules, and less work per tap. Remove the map's 3-second timer and start the map when the screen is idle | Looks pressed in under 50 ms, both early and 3 s later; action sent no later than today; one request per tap |
| 5 | **Saved quest and handover.** Saving, clearing, privacy text, and React starting from the saved quest | Every clearing test passes; buttons on reopening work sooner than today |
| 6 (held) | **Early card on reopening.** The small script, and passing taps to React | Card at about 0.5 s; the drawn and React cards match in screenshots, names and roles; early taps look pressed in under 50 ms and send one request |
| 7 (held) | **Early card on a first visit.** The script asks the API itself | Under 1.8 s on the slow connection; each API call made once |
| 8 (held) | **Service worker for the page shell,** only if reopening is still over 0.3 s | Under 0.3 s on both connections; signed-in content never stored; a new deploy replaces the old shell |

**Order (owner, 2026-12-22):** PRs 2 and 3 side by side, then 4, then 5. PRs 4 and 5 stay in the hook and shared
code where they can, because scrapbook is being built on the same hook at the same time.

**PRs 6, 7 and 8 are held.** The early card has to match the real card exactly, and scrapbook is about to replace
that card. So it gets built once, against scrapbook's.

**What holding them means:** the card keeps waiting for React until then. PRs 2 to 5 make both visits faster, but
the 1.8 s and 0.3 s targets, and the 0.5 to 0.7 s in the table above, all need the early card. After PR 5 the
card on reopening should show when handover's buttons worked: about 0.9 s on a good connection and 1.4 s on a
slow one.

### Risks

- **Two versions of the card (PR 6).** The drawn card can drift from React's. A test compares them, and it's
  drawn with plain text only, so a place name can't inject code.
- **Taps right after the card (PR 4).** Handover is 4 to 9 times over the target there, probably
  because the refresh and the map start at that moment. This is the least certain target.
- **Service worker (PR 8).** A mistake can leave people on an old version, so it's last, optional, and ships
  with a way to switch it off.
- **Session cookie (PRs 5 to 7).** The script needs to read Clerk's session cookie. That works with the mocks
  and has to be confirmed on a preview before PR 5 is ready.

## Decided by the owner (2026-12-22)

- **Handover is the direction.**
- **The early card waits for scrapbook,** so it's built once. PRs 6 to 8 are held.
- **Reopening at 0.5 to 0.7 s is fine for now.** The service worker is decided after PR 7.
- **A saved accepted quest lasts until 4 am, like the server's.** Offered and completed ones end at midnight.
- **A brief fallback font is fine if it's size-matched,** so nothing jumps when the real font arrives.
- **Sentry can load after the card,** keeping early errors. If the page dies before Sentry loads, that error is
  lost.
- **Taps are two separate things,** each measured: the button looks pressed right away without waiting for
  React, and the action happens exactly once when React is ready.
