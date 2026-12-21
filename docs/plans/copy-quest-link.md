# Copy a quest link

**Goal:** someone looking at today's quest can copy a link and send that quest to a friend.
**Tier:** T2 (1+1+2×1+1=5) · **Playbook:** feature · **Status:** in review · **Door:** two-way

The [industry-ready plan](industry-ready-plan.md) cuts sharing features. The owner asked
for this one anyway, and chose the simple public page over a public API endpoint.

## Scope

- "copy link" in the quest's details, for today's quest only. It says "link copied" for two
  seconds, or shows the link to copy by hand when the browser refuses.
- `/quest`, a public page: the place's name, its category, directions, a way into Larper.

Out of scope: leads, the journal, the share sheet, place details in link previews
(DESIGN.md: never a place in a share card), an analytics event, any API change.

## Design

`SharedQuest = { name, category, lat, lng }`. `lib/quest-link.ts` writes and reads links;
nothing else knows the format. The place is in the fragment, so no server receives it.

Rejected: a query string (every shared place would be in the host's request logs), and a
public `GET` by ID (exposes venue data without sign-in, and needs rate limits and a deploy).

Accepted: a link can be edited to show another name. The page renders text only, takes only
positions in a region Larper covers, and links nowhere but Google Maps and `/`.

## Finish condition

Tests for copying, the confirmation, a refusal and link parsing. On a production build, in
mobile Chromium and WebKit: tap, paste the real clipboard, open it signed out. Then one tap on
a real iPhone, which only the owner can do.
