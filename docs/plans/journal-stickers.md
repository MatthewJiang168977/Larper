# Journal stickers: draw one, stick it in

**Goal:** after a check-in, you draw a small doodle and stick it on your journal page.
**Status:** parked until after the pilot. Nothing here is scheduled. · **Door:** two-way until doodles are stored

It comes from the scrapbook prototype (#192, closed). Larper isn't taking that look, only the parts
below. For reference: [the `design/scrapbook` branch](https://github.com/MatthewJiang168977/Larper/tree/design/scrapbook/docs/design/scrapbook).

## The flow

1. **Check in.** The visit counts as soon as the server says so. Everything after this is optional.
2. **Draw.** A small square and one black pen, with undo, clear and skip.
3. **Stick it.** Drag the doodle onto a crumpled-paper page, or press "stick it for me".
4. **Look back.** Tap a doodle to open its entry. A visit without one is still in the list.

## Keep from the prototype

- **The drag:** the doodle lifts, tilts with speed, then slaps down. A short press opens it instead.
  Reduced motion: it moves, with no tilt or slap.
- **"stick it for me":** places it in a clear spot, so nobody has to drag.
- **Arrow keys:** move a focused doodle.
- **The list view:** every visit in plain rows, so the page is never the only way in.
- **Baked images, not live SVG filters.** With filters, the worst frame while the journal opened was
  2,102 ms; baked, it was 126 ms (single runs, headless Chrome, one desktop PC). So the crumpled
  paper ships as one image, and each doodle is drawn to a bitmap once, then moved with `transform`.

## The data

One row per visit, at most, in a new table keyed by `quest_id` with `ON DELETE CASCADE`:

| Field | Holds |
|---|---|
| strokes | lists of points, as whole numbers inside the drawing square. No image file, no timing or pressure |
| position | x and y, as fractions of the page, so it lands in the same spot on any screen |
| rotation | degrees |

The API checks ownership and that the quest is checked in, and caps strokes, points and request size.

**Export and deletion ship in the same PR as the table** ([0005](../decisions/0005-data-deletion.md)):
- **`GET /me/export`** lists each doodle's strokes, position and rotation with its visit. This needs
  code: the export names its fields one by one.
- **`DELETE /me`** removes them through the cascade from `quests`. So do `DELETE /me/history` and the
  demo's nightly reset. Writes take the `lock_user_quest` locks, so none lands after a delete.
- Tests in `data-deletion.db.spec.ts` prove the export and both deletes. The privacy page says
  doodles are stored; its backup wording covers them too.

## Not in it

Generated or ready-made stickers, denim, gingham, new fonts, pen colors or sizes, sharing doodles,
and any use of them in picks.

## Decide before building

1. **The A1 plan says "Mascot only, no stickers".** Confirm that doodles you draw are the exception.
2. **The demo account is shared.** A visitor's doodle would show to the next one until the nightly
   reset. Recommended: in the demo, keep doodles in the browser and never send them.
3. **One page or one per month?** Recommended: per month, so a page doesn't fill up.

## Finish condition

On a real iPhone and a real Android phone: check in, draw, stick, reload, and it's where you left it.
The same by keyboard, except the drawing, which can be skipped. The journal opens with no frame over
200 ms on the phone. The export and delete tests pass.
