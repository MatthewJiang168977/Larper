# Retro pixel: a visual study for Larper

**Status:** study, prototype only. Nothing here is imported by the app.

Today's quest comes on an old TV. You walk there through a pixel city, and the place gives you an
item for your shelf. The look comes from the owner's "retro" Pinterest search: wood-grain TVs,
arcade cabinets, consoles, tapes, disco balls and lanterns, in mustard, tomato red and brown.

![Four screens: the quest, the map, check-in and the shelf](../../screenshots/retro-2026-12/app.png)

![The front door: a TV and two arcade cabinets](../../screenshots/retro-2026-12/front-door.png)

More screenshots: [front door on a phone](../../screenshots/retro-2026-12/front-door-390.png),
[declining a quest](../../screenshots/retro-2026-12/not-today-390.png),
[all the sprites](../../screenshots/retro-2026-12/sprites.png).

## Look at it

Download [`larper-retro.html`](larper-retro.html) and open it in a browser. It's one file and needs
no server. Three tabs: the app, the front door and the sprites. Try "not today" first, then accept
the quest and keep pressing the red button.

| Path | What it is |
|---|---|
| `larper-retro.html` | the prototype, generated from `src/` |
| `src/px.mjs` | the palette, and a small pixel drawing kit that writes PNGs |
| `src/sprites.mjs` | every sprite, the TV, the city, the wall and the window frames |
| `src/style.css`, `src/app.js` | the look, and the interactions |
| `src/build.mjs` | builds the HTML |
| `src/fonts.mjs`, `src/fonts.css` | fetches the fonts; the fetched subsets |
| `src/shot.mjs` | takes screenshots with headless Chrome |
| `licenses/` | the fonts' SIL Open Font Licenses |

Rebuild with `node build.mjs` from `src/`. It needs a recent Node and no packages. Screenshots need
Chrome; set `CHROME_PATH` if it isn't in the default Windows location.

The drawings are original. The pins aren't in the repo, because they belong to other people.

## The system

- **Pixels:** every sprite sits on a whole-number grid with one fixed palette and no smoothing. The CSS
  variable `--px` sets how big one art pixel is.
- **Jersey 20:** headings, buttons and the blob talking.
- **Atkinson Hyperlegible Next:** place names, details and notes. Larper OS already uses both fonts.
- **Motion:** the TV runs at 8 frames a second. Declining cuts to static, then to the blob asleep.
  With reduced motion, the TV holds still and the walk jumps to its end.
- **List view:** the shelf also has a plain list.

## Checked, and not checked

- **Flow, in headless Chrome at 390 x 844:** decline, undo, accept, too far away, check in, note, save,
  shelf and list. Every visible button on the shelf screen is at least 44 px tall.
- **Width:** no sideways scroll in the app at 390 px, or on the front door at 390 and 768 px.
- **Contrast:** nine main text and background pairs, calculated from their colours, are 5.3:1 or better.
  Text over scan lines wasn't measured.
- **Not checked:** a real phone, Safari or Firefox, a screen reader, or the reduced-motion version.
- **Sample content:** the places, notes, map and distances are made up. The "you" tab isn't designed.

## If parts of it are kept

Recommended: keep the TV front door and the "you got: soft serve!" moment, and leave the full pixel
look out of the everyday screens, where it would compete with A1.

**Decided on 2026-12-21:** retro is Larper's third look, after scrapbook and clean
([`real-screens.md`](../../plans/real-screens.md)). Kept items are allowed, one per kind of place
([`journal-stickers.md`](../../plans/journal-stickers.md)). The questions as first asked:

1. **Does the landing page stay retro?** That changes the plan's "Other pages" step.
2. **Do collected items count as stickers?** The shelf and the "you got" moment both show one per place.
3. **Where does the item art come from?** One sprite per category is realistic. One per place isn't.
