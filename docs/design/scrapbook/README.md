# Scrapbook: a visual direction for Larper

**Status:** Approved as a full Larper look. Nothing in it gets dropped without the owner's OK.

This is a design reference. Nothing here is imported by the app.

Every place you reach leaves a sticker, and you stick it in your journal wherever you like. Over
time the journal becomes a collage of where you've been. The look comes from the owner's Pinterest
board: denim, gingham, cherry red, ballpoint blue, white-edged cutouts, loud packaging and
deadpan little faces.

![Four screens: the quest, the map, check-in and the journal](../../screenshots/scrapbook-2026-12/app.webp)

## Look at it

Download [`larper-scrapbook.html`](larper-scrapbook.html) and open it in a browser. It's one file and
needs no server. Three tabs: the app, a landing page study, and the sticker set. To see the main idea,
accept the quest, keep pressing the red button until you're there, then drag the sticker onto the page.

| Path | What it is |
|---|---|
| `larper-scrapbook.html` | the prototype, generated from `src/` |
| `src/art.mjs` | the 22 stickers, as SVG. Swap a drawing by replacing its entry |
| `src/pilot.mjs` | tea, coffee, pastry and pizza for the pilot, two candidates each, until the owner picks |
| `pilot-stickers.webp`, `src/sheet.mjs` | every sticker people can keep, in two groups: place stickers and extras. And the script that makes it |
| `src/style.css`, `src/app.js` | the look, and the interactions |
| `src/build.mjs`, `src/bake.mjs` | builds the HTML; renders the art to WebP |
| `src/fonts.mjs`, `src/fonts.css` | fetches the fonts; the fetched subsets |
| `licenses/` | the fonts' SIL Open Font Licenses |
| `research/` | the earlier field guide, its source notes and a first concept |

Rebuild with `node build.mjs` from `src/`. It needs a recent Node (built and tested on 26) and Chrome.
Set `CHROME_PATH` if Chrome isn't in the default Windows location.

## From the board to Larper

| On the board | Here |
|---|---|
| Blue and red collage | Denim background, gingham and plaid scraps, spiral, stamp, white-edged cutouts |
| Mango juice carton | Quest posters, and "why this place" set as a nutrition label |
| Blue pen sketchbook | The hand-drawn map |
| Characters in blue scarves | The blob's scarf. Its body is still A1's outline |
| Captions like "Fish." | Short, deadpan captions |
| Frog hood, mouse in a wizard hat | The blob in a frog hood, and a rat wizard |

The drawings are original. The board's images aren't in the repo, and neither are the screenshots
gathered during the research, because they belong to other people. The research notes link to them.

## The system

| Colour | Value | Job |
|---|---|---|
| denim | `#27406a` | the background |
| ballpoint | `#2b57a7` | selected states, map lines, your notes |
| cherry | `#b4262c` | the one main action, and the route |
| mango | `#e3b62f` | quest posters, your own chat bubble |
| frog | `#a9bd6a` | posters, parks |
| sky | `#c3d5e6` | quiet choices |
| milk | `#f8f9f6` | cards |
| ink | `#17223b` | text and outlines |

- **Dela Gothic One:** quest names and big moments.
- **Darumadrop One:** the blob talking, and anything you wrote.
- **Zen Maru Gothic:** everything you need to read while walking.

**Motion.** A sticker lifts and tilts as you drag it, then slaps down. That is the one big moment.
With reduced motion, animations and transitions are off and the walk jumps to its end.

**Without dragging.** "stick it for me" places the sticker, and arrow keys move a focused one. The
journal also has a plain list view.

## Speed

The torn edges and white borders come from SVG filters. Run live, they were slow to appear, so the
build bakes them into WebP. Headless Chrome on one desktop PC, 390 x 844 at 2x, opening the journal:

| | Worst frame while it appears | While dragging |
|---|---|---|
| Live filters | 2,102 ms | 37 fps |
| Baked | 126 ms | 60 fps |

These are single runs of a prototype, not a benchmark of Larper. The file is about 1.3 MB because it
holds every image and font. The app would load only the stickers on screen.

## Checked, and not checked

- **Checked in Chrome at 390 x 844:** decline, accept, too far away, check in, drag, note, save, and
  the entry opening in the journal. No sideways scroll at 390 or 1440 px.
- **Not checked:** a real phone, Safari or Firefox, a screen reader, or an automated contrast test.
- **Sample content:** the places, notes, map and distances are made up. The "you" tab isn't designed.

## What it would change

**Decided on 2026-12-21:** this is Larper's first look and the pilot look. The answers are in
[`real-screens.md`](../../plans/real-screens.md) and
[`journal-stickers.md`](../../plans/journal-stickers.md). The questions as first asked:

1. **Do stickers replace the A1 plan's "Mascot only, no stickers"?** Recommended: yes. They are the idea.
   The blob, the dock and the
   quest flow stay as A1 has them.
2. **Where does each place's art come from?** Recommended: one drawing per category, about 20 to
   start. Drawing every place isn't possible.
3. **Is sticker placement saved?** It needs somewhere to live, so a small API and data change. Until
   then, a fixed layout worked out from the entry would do.
4. **Real data.** Quest headlines, saved-spot counts and "times you've been" are sample lines. The
   facts label should list only what the data supports, even if that's two rows.

The landing page began as a study of how far the look stretches. Landing and sign-in now use this look
too. The quest and map screen comes first.
