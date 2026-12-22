# Journal stickers: keep something from each visit

**Goal:** after a check-in, you keep Larper's item for that kind of place, or draw your own.
**Status:** parked until after the pilot. Nothing here is scheduled. · **Door:** two-way until items are stored

The look isn't chosen. Two prototypes are candidate team looks for after the pilot, and this plan
works with either, or with a plain paper page:

- **Scrapbook** (#192, closed; [branch](https://github.com/MatthewJiang168977/Larper/tree/design/scrapbook/docs/design/scrapbook)):
  you stick items on a collage page.
- **Retro pixel** (#195; [branch](https://github.com/MatthewJiang168977/Larper/tree/design/retro-pixel/docs/design/retro)):
  items stand on a shelf.

## The flow

1. **Check in.** The visit counts as soon as the server says so. Everything after this is optional.
2. **Pick.** Take Larper's item, or draw your own: a small square and one pen, with undo and clear.
   Or skip.
3. **Caption.** One optional line, up to 140 characters.
4. **Place it.** On a page, drag it or press "stick it for me". On the shelf there's nothing to place.
5. **Look back.** Tap an item to open its entry. A visit without one is still in the list.

## Keep from the prototypes

- **The drag** (page looks): the item lifts, tilts with speed, then slaps down. A short press opens
  it instead. Reduced motion: it moves, with no tilt or slap.
- **"stick it for me":** places it in a clear spot, so nobody has to drag.
- **Arrow keys:** move a focused item.
- **The list view:** every visit in plain rows, in every look.
- **Baked images, not live SVG filters.** With filters, the scrapbook's worst frame while the journal
  opened was 2,102 ms; baked, it was 126 ms (single runs, headless Chrome, one desktop PC). Textures
  ship as images, and a drawing is turned into a bitmap once, then moved with `transform`.

## The data

What you kept, not how it looks. One row per visit, at most, in a new table keyed by `quest_id` with
`ON DELETE CASCADE`:

| Field | Holds |
|---|---|
| item type **or** strokes | exactly one. The type is a key from the list below. Strokes are lists of points, as whole numbers inside the drawing square: no image, color, thickness, timing or pressure |
| caption | optional plain text, one line, 1 to 140 characters |
| position | optional x and y of the item's center, as fractions of the page |

Each look draws the same row its own way:

| Look | Item or strokes | Position |
|---|---|---|
| Paper page | on crumpled paper | used |
| Scrapbook page | as a white-edged sticker | used |
| Shelf | as pixel art | ignored: ordered by check-in date, newest first |

- **No position yet** (skipped, or kept while the look was a shelf): a page look puts it in a clear spot.
- **No rotation, size, color or look is stored.** A look that tilts items works the angle out from the
  quest's ID, so an item always tilts the same way.
- **The server sets the item type** from the place when you keep it, so a later category change doesn't
  swap your item. Type keys are never renamed or reused.
- The API checks ownership and that the quest is checked in, and caps strokes, points and request
  size. The API and a database check both enforce the caption limit, as curation notes already do.

## Captions are your words

Export, deletion and the privacy page ship in the same PR as the table
([0005](../decisions/0005-data-deletion.md)):

- **`GET /me/export`** lists each visit's item type or strokes, caption and position. This needs code:
  the export names its fields one by one.
- **`DELETE /me/history` and `DELETE /me`** remove them through the cascade from `quests`. So does the
  demo's nightly reset. Writes take the `lock_user_quest` locks, so none lands after a delete.
- **The privacy page** names captions and drawings under "Download my data" and "Delete my history".
  Its backup wording already covers deleted data. "What Larper keeps" in the account window
  (`data-copy.ts`) names them too.
- **Nowhere else.** Captions show as plain text, only to you. They stay out of logs, events, PostHog
  and Sentry, and are never used in picks.
- Tests in `data-deletion.db.spec.ts` prove the export and both deletes, captions included.

## Item types

One per kind of place, never one per place. These 29 cover all 150 tags in
[`taxonomy.yaml`](../../workers/internal/taxonomy/taxonomy.yaml). A place can have several tags, so
**the first row that matches wins**: a ramen izakaya gives noodles, not a drink. A dash means not drawn yet.

| Type | Tags | #192 | #195 |
|---|---|---|---|
| `photo` | photobooth, film-camera | photo strip | camera |
| `ice-cream` | soft-serve, ice-cream, shaved-ice | soft serve | soft serve |
| `dumpling` | dumplings | dumpling | dumpling |
| `noodles` | ramen, noodles, hand-pulled-noodles, hot-pot | – | ramen |
| `fish` | seafood, sushi, omakase-counter | fish | fish |
| `deli` | deli, bagel | deli cat | deli cat |
| `pizza` | pizza-slice | – | – |
| `taco` | tacos | – | – |
| `pastry` | bakery, donut, mochi, ube, black-sesame, dessert, chocolate, candy | – | – |
| `tea` | matcha, hojicha, bubble-tea, thai-tea, tea-house | – | – |
| `music` | vinyl, jazz, live-music, listening-bar, piano-bar, instruments | tape | tape, record |
| `disco` | karaoke, dancing, dance-class | – | disco ball |
| `ticket` | comedy, theater, cinema, circus | – | ticket |
| `game` | arcade, video-games, board-games, escape-room, hobby-shop | – | arcade cabinet, handheld |
| `sport` | bowling, billiards, mini-golf, skating, climbing, target-sports, combat-sports, skate-surf, bike | – | – |
| `book` | used-books, bookstore, comics, zines, library, stationery | – | – |
| `art` | gallery, museum, public-art, art-supply, tattoo | – | – |
| `animal` | creatures, cat-cafe, dog-park | pigeon | – |
| `water` | waterfront, on-the-water | "by the water" stamp | – |
| `plant` | plants, botanical, park, trail | – | potted flower |
| `mystic` | mystic, crystals, spooky | – | – |
| `bath` | bathhouse, meditation, fragrance | – | – |
| `find` | thrift, antiques, flea-market, boutique, sneakers, home-goods, souvenirs, costume | – | – |
| `landmark` | historic, cemetery, temple, cultural-center, social-club | – | – |
| `grocery` | specialty-grocery, cheese, market, juice-bar | juice carton | orange |
| `drink` | speakeasy, cocktail-bar, dive-bar, wine-bar, natural-wine, beer, whiskey, sake, tiki, pub, izakaya, hookah, cigar, hotel-bar, queer-bar, sports-bar, lounge | – | soda bottle |
| `coffee` | specialty-coffee, cafe, hk-cafe, internet-cafe | – | – |
| `plate` | korean, japanese, chinese-regional, chinese, southeast-asian, south-asian, middle-eastern, caucasus-central-asian, african, caribbean, latin-american, eastern-european, european, italian, diner, bbq-southern, vegan, food-hall, street-food, brunch, halal, kosher, korean-bbq, theme-restaurant, fresh-pasta | – | – |
| `star` | anything else: mall, rooftop, underground, late-night | star | star |

**Covered:** #192 has 10 of 29 and #195 has 14. Eight are in both, and 13 are in neither. Some matches
are loose: the orange, the juice carton, the soda bottle and the pigeon were drawn for fun, not for
a category. The paper page has no items of its own yet.

## Not in it

Choosing or building a look, or letting users switch looks. An item for a single place, generated art,
pen colors or sizes, and sharing items or captions.

## Decide before building

1. **The A1 plan says "Mascot only, no stickers".** Confirm that kept items, Larper's and yours, are
   the exception.
2. **The demo account is shared.** A visitor's caption or drawing would show to the next one until the
   nightly reset. Recommended: in the demo, keep both in the browser and never send them.
3. **One page or one per month?** Recommended: per month, so a page doesn't fill up. The shelf can
   split the same way.
4. **Can you change a caption later?** Recommended: yes, edit or clear it, so removing one line doesn't
   mean deleting your history.

## Finish condition

On a real iPhone and a real Android phone: check in, keep Larper's item with a caption, and it's there
after a reload. Do it again with a drawing. In a page look, both are where you left them. The same works
by keyboard, except the drawing. The journal opens with no frame over 200 ms on the phone. Every tag maps
to one type, and the export and delete tests pass.
