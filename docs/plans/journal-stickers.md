# Journal stickers: keep something from each visit

**Goal:** after a check-in you get a sticker for that kind of place, put it on your journal page, and can
write a line about it.
**Status:** part of the pilot. Its database and API are built (migration 0028); its screens are PR 2 of
[real-screens.md](real-screens.md). · **Door:** one-way once people's stickers are stored
**Drawings:** [the approved scrapbook look](../design/scrapbook/README.md) (#192)

## Decided with the owner (2026-12-21)

- **Pilot:** scrapbook's color stickers. **After the pilot:** draw your own, in black pen.
- **Stickers kept from a visit are allowed.** This replaces the A1 plan's "Mascot only, no stickers".
- **Extras:** 12 stickers that aren't tied to a kind of place, offered only when you swap. See [Extras](#extras).
- **Clean shares these stickers. Retro uses its pixel items.**
- **One page per month.**
- **People can change it later:** edit or clear a caption, and remove or swap a sticker. The visit
  itself never changes.
- **In the demo,** captions and placements stay in the browser.
- **Captions** are up to 140 characters. Labels show one shortened line. The opened entry and screen
  readers get all of it.

## The flow

1. **Check in.** The visit counts as soon as the server says so. Everything after this is optional.
2. **Stick it.** Drag the sticker onto this month's page, press "stick it for me", or skip.
3. **Caption.** One optional line, or skip.
4. **Look back.** Tap a sticker to open its entry. A visit without one is still in the list.
5. **Change it.** The entry has "edit caption", "swap sticker" and "remove sticker". Removing asks
   nothing and offers "undo". A visit with no sticker offers "add a sticker".

## What the pilot has

- **The drag:** the sticker lifts, tilts with speed, then slaps down. A short press opens it instead.
  Reduced motion: it moves, with no tilt or slap.
- **"stick it for me":** places it in a clear spot, so nobody has to drag.
- **Arrow keys:** move a focused sticker. Its new spot is announced in words, such as "top left".
- **The list view:** every visit in plain rows, with its sticker and caption.
- **Baked images, not live SVG filters.** With filters, #192's worst frame while the journal opened was
  2,102 ms; baked, it was 126 ms (single runs, headless Chrome, one desktop PC). The page loads only
  the stickers on it, and moves them with `transform`.
- **Labels:** one line, cut with "…" by CSS, so the full caption stays in the page. The sticker's name for
  screen readers is the place, then the full caption.
- **Months:** the page shows check-ins from one New York month, with buttons to earlier ones.

## The data

What you kept, not how it looks. One row per visit, at most, in a new table keyed by `quest_id` with
`ON DELETE CASCADE`:

| Field | Holds |
|---|---|
| item type | a [place type](#sticker-types) or an [extra](#extras), or empty after "remove" |
| caption | plain text, one line, 1 to 140 characters, or empty |
| position | x and y of the sticker's center, as fractions of the page, or empty |

- **The type is stored even when its art is missing.** Before the taco was drawn, a taco place stored
  `taco` and showed the star. Now old visits show the taco, with no data change.
- **The server picks the first type** from the place's tags and saves it, never an extra, so a later category change
  doesn't swap your sticker. Swapping saves the type you chose. The server accepts only listed types, and
  they're never renamed or reused.
- **Remove and clear are updates, not deletes.** The API has no delete permission on people's data, and
  this keeps it that way. Removing a sticker keeps its caption, in the entry and the list, and its spot, so
  undo only sends the type back. The export lists the spot of a removed sticker too.
- **No position yet:** the page puts it in a clear spot.
- **No rotation, size, color or look is stored.** The tilt is worked out from the quest's ID, so a sticker
  always tilts the same way.
- **Retro's shelf** ignores position and orders by check-in date, newest first.
- **Drawings, later,** add one field, strokes: lists of points, with no image. A visit then has a type or
  strokes, never both.

**Saving:** `PUT /quests/:id/sticker` with `{ type?, caption?, position?: { x, y } }`. It answers with
everything stored, can be repeated safely, and is limited to 30 a minute and 300 an hour. It refuses unless
the quest is yours (404) and checked in (409). The check-in never waits for it: if saving fails, the visit
still counts and the sticker can be added later.

- **A missing field stays as it is, and `null` clears it.** So editing a caption can't undo a move made in
  another tab.
- **After "skip", the web app must send `type: null`** with the caption. On a visit's first save, a missing
  type is what makes the server give the place's sticker. `type: null` stores no sticker, and later saves
  don't add one unless they name a type.
- **The API takes an extra on any save.** It can't tell "add a sticker" from "undo a remove", so showing
  extras only under "swap sticker" is the web app's rule.
- **Caption length counts Unicode characters**, as Postgres does: most emoji are 1, and an emoji joined from several
  counts each part. JavaScript's `.length` counts most emoji as 2, so the web app must count as `textLength`
  in `apps/api/src/text/one-line.ts` does. That file also holds the rest of the rule: no line breaks or
  control characters, and not blank-looking. The database enforces the same rule, and a test compares the
  two for every character.
- **The types and tags** are in `apps/api/src/stickers/sticker-types.ts`. Like `one-line.ts` it imports nothing, so web
  tests can load both files.

**One month:** `GET /quests/check-ins?month=2026-12` returns every check-in in that New York month, newest
first, or the current month without `month`. Each has its place, its sticker (`null` if nothing was saved)
and `placeType`, the sticker that place gives. `earlier` is the previous month that has a check-in, for the
button. An empty or future month is an empty list, and a badly formed one is a 400.

## The demo

The demo account is shared, so nothing a visitor keeps is sent: not the sticker, its spot or the caption.
The browser holds it for that tab and clears it on sign-out. The API refuses these saves for the demo
account, so a mistake in the web app can't leak one visitor's words to the next. A line under the caption
box says "demo: this stays in your browser".

## Captions are your words

Export, deletion and the privacy page ship with the table or before any screen uses it
([0005](../decisions/0005-data-deletion.md)):

- **`GET /me/export`** lists each visit's sticker type, caption and position. This needs code: the
  export names its fields one by one.
- **`DELETE /me/history` and `DELETE /me`** remove them through the cascade from `quests`. Writes take
  the `lock_user_quest` locks, so none lands after a delete.
- **The privacy page** names stickers and captions under "Download my data", "Delete my history" and
  "Backups". So does "what Larper keeps" in the account window (`data-copy.ts`).
- **Backups:** a caption you clear can stay in backups for about 3 weeks, as deleted data does today.
- **Nowhere else.** Captions show as plain text, only to you. They stay out of logs, events, PostHog and
  Sentry, and are never used in picks.
- Tests in `data-deletion.db.spec.ts` prove the export and both deletes, captions included.

## Sticker types

**Place types.** One per kind of place, never one per place. These 30 cover all 150 tags in
[`taxonomy.yaml`](../../workers/internal/taxonomy/taxonomy.yaml). A place can have several tags, so
**the first row that matches wins**: a ramen izakaya gives noodles, not a drink. A dash means not drawn.

| Type | Tags | Pilot sticker | Retro item (#195) |
|---|---|---|---|
| `photo` | photobooth, film-camera | photo strip | camera |
| `ice-cream` | soft-serve, ice-cream, shaved-ice | soft serve | soft serve |
| `dumpling` | dumplings | dumpling | dumpling |
| `noodles` | ramen, noodles, hand-pulled-noodles, hot-pot | ramen bowl | ramen |
| `fish` | seafood, sushi, omakase-counter | fish | fish |
| `deli` | deli, bagel | deli cat | deli cat |
| `pizza` | pizza-slice | pizza | – |
| `taco` | tacos | taco | – |
| `pastry` | bakery, donut, mochi, ube, black-sesame, dessert, chocolate, candy | pastry | – |
| `boba` | bubble-tea, thai-tea | boba | – |
| `tea` | matcha, hojicha, tea-house | tea | – |
| `music` | vinyl, jazz, live-music, listening-bar, piano-bar, instruments | tape | tape, record |
| `disco` | karaoke, dancing, dance-class | disco ball | disco ball |
| `ticket` | comedy, theater, cinema, circus | ticket | ticket |
| `game` | arcade, video-games, board-games, escape-room, hobby-shop | game controller | arcade cabinet, handheld |
| `sport` | bowling, billiards, mini-golf, skating, climbing, target-sports, combat-sports, skate-surf, bike | bowling pin and ball | – |
| `book` | used-books, bookstore, comics, zines, library, stationery | open book | – |
| `art` | gallery, museum, public-art, art-supply, tattoo | paint palette | – |
| `animal` | creatures, cat-cafe, dog-park | pigeon | – |
| `water` | waterfront, on-the-water | "by the water" stamp | – |
| `plant` | plants, botanical, park, trail | potted plant | potted flower |
| `mystic` | mystic, crystals, spooky | crystal ball | – |
| `bath` | bathhouse, meditation, fragrance | bathtub | – |
| `find` | thrift, antiques, flea-market, boutique, sneakers, home-goods, souvenirs, costume | thrifted sweater | – |
| `landmark` | historic, cemetery, temple, cultural-center, social-club | columned building | – |
| `grocery` | specialty-grocery, cheese, market, juice-bar | juice carton | orange |
| `drink` | speakeasy, cocktail-bar, dive-bar, wine-bar, natural-wine, beer, whiskey, sake, tiki, pub, izakaya, hookah, cigar, hotel-bar, queer-bar, sports-bar, lounge | cocktail | soda bottle |
| `coffee` | specialty-coffee, cafe, hk-cafe, internet-cafe | coffee | – |
| `plate` | korean, japanese, chinese-regional, chinese, southeast-asian, south-asian, middle-eastern, caucasus-central-asian, african, caribbean, latin-american, eastern-european, european, italian, diner, bbq-southern, vegan, food-hall, street-food, brunch, halal, kosher, korean-bbq, theme-restaurant, fresh-pasta | plate, fork and knife | – |
| `star` | anything else: mall, rooftop, underground, late-night | star | star |

**For the pilot:** every type has its own sticker: 9 from #192, 5 from #197, and 15 the owner approved on
2026-12-24. Only `star` shows the star. Some #192 matches are loose: the juice carton and the pigeon were drawn for fun,
not for groceries and animals.

**The new art:** tea, boba, coffee, pastry and pizza, in #192's style: thick ink outline, flat color, small
deadpan face, white cut edge. They're baked at the same size as the others. The owner picked these five
drawings on 2026-12-21.

### Extras

12 more stickers people can keep, from #192's drawings, used exactly as they are. They're stored like any
other type, so the server and the database check accept 42 types: 30 place types and these 12.

| Group | Type | Sticker | Drawing in `art.mjs` |
|---|---|---|---|
| little guys | `blob` | blob | `blob` |
| little guys | `trust-me` | trust me | `smug` |
| little guys | `made-it` | made it | `happy` |
| little guys | `sleepy` | closed | `sleepy` |
| little guys | `bwa` | bwa | `bwa` |
| little guys | `grumpy` | not today | `no` |
| little guys | `frog-mode` | frog mode | `frog` |
| others | `rat` | rat | `rat` |
| others | `cherries` | cherries | `cherries` |
| others | `denim-star` | denim star | `dstar` |
| others | `red-swirl` | red swirl | `swirl` |
| others | `blue-swirl` | blue swirl | `bswirl` |

- **Never given by a check-in.** The place's own sticker always comes first. Extras appear only under
  "swap sticker", not under "add a sticker".
- **They never match a tag,** and they have no [poster line](real-screens.md#poster-lines-pr-1).
- **`sleepy` and `grumpy` are only the stored names.** People see "closed" and "not today". Those two names
  already mean skip reasons, so the types don't use them.
- **`star` and `denim-star` are different types.** `star` is the red one places fall back to.
- **Retro** has no pixel versions, so there an extra shows the star, like any type without art.

**Swapping** offers 27 stickers: the little guys at the top, then the other extras, then the 15 pilot place
stickers, the star included. Their art loads when the list opens, not with the journal.

## Not in it

Drawing your own sticker, until after the pilot. A sticker for a single place, generated art, resizing or
rotating stickers, sharing stickers or captions, and any use of them in picks.

## Finish condition

- On a real iPhone and a real Android phone: check in, drag the sticker, write a caption, reload, and it's
  where you left it. Then edit the caption, swap the sticker, remove it and undo.
- The same works with a keyboard and a screen reader, and with reduced motion.
- With 31 stickers on a page, the journal opens with no frame over 200 ms on the phone, and dragging stays
  smooth.
- Two demo visitors in a row see nothing of each other's.
- Every tag maps to one place type, and no tag maps to an extra. A check-in never gives an extra, and
  swapping to one saves, reloads and exports like any other type. The export, delete and ownership tests pass.

What has to be true before the pilot starts is one list, in
[real-screens.md](real-screens.md#before-the-pilot-starts).
