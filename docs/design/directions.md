# Three design directions

Static comps of three looks to replace Larper OS. None of them is applied: the app, its shared
components and its tokens are unchanged. The comps live in the design lab, which returns a 404 in
production.

- Comps: `/design-lab/directions` (an index with every phase palette and its contrast), then
  `/design-lab/directions/<signage|print|field-guide>/<quest|quest-night|sign-in|journal>`.
- Code: `apps/web/app/design-lab/directions/`. Palettes are in `palettes.ts`, and
  `palettes.test.ts` holds every text pair to 4.5:1.
- Screenshots at 390 and 1440 wide: `docs/design/directions-screenshots/`.

All three keep what the product needs: one quest at a time, honest "why this place" reasons, the
unverified-hours note, 44px tap targets (the main buttons are 52px), a visible focus ring, words
as well as colour for every state, and no motion under `prefers-reduced-motion`. The places are
made up, and the map is drawn by hand in SVG: no tiles and no map data.

## Where Larper OS falls short

Matthew's read is that Larper OS looks like generic AI neo-brutalism. A critique of the current
look agrees, for these reasons:

- **It is borrowed from software, not from the city.** Cream windows, striped title bars, a menu
  bar and desktop icons describe a computer. Larper is about walking to a door in New York, and
  none of the look comes from there.
- **The hard offset shadow and the 1px black border are the category default.** Without a reason
  in the product, they read as a template rather than a choice.
- **The pixel face does the brand's work alone.** Jersey 20 can only be used at display sizes, so
  the rest of the page falls back to a neutral sans and the voice disappears below the title.
- **The pastels are ambient, not meaningful.** Butter, pink, aqua and mint are decoration. The one
  system with real meaning, the map's five sun phases, does not reach the interface.
- **Lowercase everything flattens hierarchy.** Labels, titles and buttons share one register.

So each direction below takes its look from a New York medium, and each one connects the map's
five phases to the interface.

## Decisions made without asking

The brief allowed no questions mid-task, so these were decided and are open to change:

- **Comps cover three screens per direction:** the quest sheet over the map (in the day phase,
  plus a night version at 390), sign-in, and one journal entry. Other screens (onboarding, your
  data, the landing page) are left out.
- **Sign-in shows the shape of today's flow** (email, continue, Google, the shared demo, sign up)
  with static stand-ins, not Clerk.
- **The voice stays lowercase for labels and buttons.** Field guide's prose and its cover use
  sentence case and a capital L, because a printed journal does.
- **Sample "why this place" reasons are ones the data could back up** ("you liked two tea
  counters"). An early draft had "open until 9 pm" next to "hours unverified"; it was removed
  because the two contradict each other.
- **Fonts are Google Fonts under the OFL,** loaded with `next/font/google`. That downloads them at
  build time and serves them from our own origin.
- **Phase palettes:** the map keeps its existing five palettes (`DESIGN.md`, Map phases). Each
  direction adds one accent colour per phase, picked to echo that phase's hue (dawn violet, day
  pink-red, golden amber, dusk coral, night lamp light or neon) rather than computed from the map
  hexes, plus a day surface and a night surface. The tables measure flat surfaces.
  Where texture does sit under text, its darkest pixel is measured too (below, per direction).

---

## 1. Signage

![signage quest, 390](directions-screenshots/signage-quest-390.webp)

**What it borrows.** Enamel street and station signs: a flat face with rounded corners and a
white keyline set in from the edge, white type on black plates, a coloured stripe under the band,
and arrow tiles for direction. Information is set out like a timetable. It is inspired by New York
transit signage but copies no system: no route circles with letters, no logos, and no official
colours.

**Type.** Archivo (OFL) is a grotesk with a width axis. It is used at 75 to 85% width for sign
plates and at normal width for labels. Public Sans (OFL), a civic text face, sets the body.

**Colour.** White enamel `#F5F2EA` with ink `#111111`. At night the sheet turns to black enamel.
Each phase has a "line colour" that echoes its map palette:

| phase | accent | text on accent | ink on ground | accent as text |
|---|---|---|---|---|
| dawn | `#4B3F8F` | white 8.73 | 16.88 | 7.80 |
| day | `#B02E59` | white 6.21 | 16.88 | 5.55 |
| golden | `#E8A317` | black 8.71 | 16.88 | `#8A5A00` 5.30 |
| dusk | `#B8402A` | white 5.52 | 16.88 | 4.93 |
| night | `#F2B33D` | black 10.15 | 16.75 on `#121212` | 10.07 |

Muted text is 6.41:1 on day surfaces and 8.90:1 at night.

**Borders, shadows, texture.** These come from enamel: an inset keyline, rounded corners, and a
small, soft drop shadow, as for a sign mounted on a wall. There is no texture; enamel is smooth.

**Why it fits Larper.** The quest is used while walking, on a phone, often in daylight, and street
signs are built for that: big type, very high contrast, and one glance to read them. "Line colour
per phase" gives the five phases a job in the interface. It is the most New York of the three,
and the voice ("7 min walk", "not today") already reads like a sign.

**Risks.** It could come too close to MTA signage. Keep away from route bullets, the Helvetica
plus black-band combination as a whole, and official line colours. It can feel civic or cold;
the journal is its weakest screen. Black plates are heavy, so use one per screen.

![signage sign-in, 1440](directions-screenshots/signage-sign-in-1440.webp)

---

## 2. Print

![print quest, 390](directions-screenshots/print-quest-390.webp)

**What it borrows.** Risograph zines (one spot ink per issue, printed slightly off register over
black, with grain), deli and bodega menu boards (dotted leaders between item and price), and
museum ticket stubs (a perforated stub, punched notches, "admit one" and a serial number).

**Type.** Young Serif (OFL), a heavy old-style serif with a menu-board warmth, sets titles and
body. DM Mono (OFL) sets the ticket data, labels and buttons, because those are measurements,
dates and numbers.

**Colour.** Newsprint `#F2ECDF` with riso black `#1C1A17`. At night, dark stock `#22202B` with
cream ink. Each phase has a riso ink as a fill, plus a denser version where the ink has to be
text:

| phase | ink (fill) | text on ink | ink on ground | ink as text |
|---|---|---|---|---|
| dawn | medium blue `#3255A4` | white 7.07 | 14.75 | 6.00 |
| day | fluorescent pink `#FF48B0` | black 5.63 | 14.75 | `#C2186F` 4.88 |
| golden | yellow `#FFE800` | black 13.89 | 14.75 | `#7A5F00` 5.15 |
| dusk | orange `#FF6C2F` | black 6.15 | 14.75 | `#B0390A` 5.19 |
| night | fluorescent pink `#FF48B0` | black 5.63 | 12.92 on `#22202B` | 5.20 |

Muted text is 6.22:1 by day and 7.31:1 at night.

**Borders, shadows, texture.** Paper lies flat, so there are no drop shadows. The texture is grain
(an SVG noise tile) and misregistration: a second copy of each title in the phase ink, offset by
3px and multiplied. Edges are perforations, CSS-masked notches and dotted leaders. Grain and the
halftone sun appear only on the map and the sign-in cover, never under the ticket's text. On the
cover, the title and tagline do sit on grain: ink on the darkest grain pixel is 10.96:1. The title
crosses the halftone: ink on the pink dots is 5.63:1. The issue line sits on a flat paper label,
because muted text on the darkest grain would be only 4.62:1. The comps draw the cover by day
only. A night cover would need the halftone moved off the title, because cream ink on pink is
2.49:1.

**Why it fits Larper.** A quest is a small, odd, printed-feeling thing, like a ticket to one
place. The ticket stub gives the quest number and date a natural home, and the menu board makes
"walk / distance / hours" scannable. It has the most personality of the three, and New York's zine
and bodega culture is real.

**Risks.** Riso has become a design trend of its own, so it could date fast. Overprint and grain
cost legibility at small sizes; keep them to titles and never under body text. Fluorescent pink
needs its dense text version, and the pure ink can never be text. Mask and blend effects need
care on low-end phones.

![print journal, 1440](directions-screenshots/print-journal-1440.webp)

---

## 3. Field guide

![field guide quest, 390](directions-screenshots/field-guide-quest-390.webp)

**What it borrows.** Naturalist field journals and museum specimen labels: laid paper, iron-gall
ink, a double-ruled label with typed fields ("habitat", "distance", "hours"), a catalogue number,
italic common names, a cloth-bound cover, and engraved survey maps with hatching and dashed
contours. A check-in earns a passport-style stamp, which extends the done stamp Larper already
has.

**Type.** EB Garamond (OFL), a book serif with a true italic for the kind of place and the field
notes. Courier Prime (OFL), a typewriter face, sets the labels and buttons, as on a typed specimen
label.

**Colour.** Laid paper `#F1E8D5` with iron-gall `#2A2119`. At night, `#1F1C24` with cream ink.
Each phase has one stamp-pad colour:

| phase | stamp ink | text on ink | ink on ground | stamp as text |
|---|---|---|---|---|
| dawn | `#4F4A8C` | white 7.80 | 12.96 | 6.41 |
| day | `#A12F45` | white 6.98 | 12.96 | 5.73 |
| golden | `#7D5410` | white 6.67 | 12.96 | 5.48 |
| dusk | `#A13E2A` | white 6.49 | 12.96 | 5.33 |
| night | `#E0A458` | `#1F1C24` 7.70 | 13.19 | 7.70 |

Muted text is 5.36:1 by day and 7.33:1 at night.

**Borders, shadows, texture.** A double rule (1px, a gap, 1px). Paper resting on paper gets a
short, soft shadow. The paper has a faint laid-line texture from a repeating gradient, and it does run under
text. Each line is 3% ink over the paper. On a line, muted text is 5.03:1 by day and 6.84:1 at
night, and stamp-ink text is at least 4.99:1 (dusk). The cover weave darkens the cloth by up to 5%,
and the cover text on it is at least 6.97:1. The stamp
is inked unevenly with an SVG noise filter. Its text sits in a decorative SVG; the status is also
written out.

**Why it fits Larper.** The product already uses this vocabulary: the journal component says
"field journal" and "habitat", and there is a done stamp. Specimen-label discipline matches
"never claims more than the data supports": typed fields, and "unverified" in a dashed box. It is
the warmest of the three for the journal.

**Risks.** It is the least specifically New York of the three; the city has to come from the
content. It can tip into twee or "cottagecore". It is close to the older field-journal token set
(Fraunces and JetBrains Mono) that Larper already moved away from, so it may feel like going
back. Small serif and typewriter text in sunlight is the least legible of the three.

![field guide journal, 1440](directions-screenshots/field-guide-journal-1440.webp)

---

## Recommendation: signage

Signage is the strongest fit for the screen that matters most, the quest sheet on a phone outside.
It has the highest contrast of the three (16.9:1 body text), the largest and clearest type, and a
reason for every colour: the phase is the line colour. It is rooted in New York without needing a
costume, and it needs no textures or blend effects to hold up, so it is the cheapest to build well
and to keep fast.

Its weak spot is warmth, mostly in the journal. The fix is to borrow one thing from the field
guide: the passport stamp for a place you actually reached, inked in the phase colour. Print is
the most distinctive, but the riso trend and its legibility costs make it the riskiest choice for
an app used while walking.

None of this is applied. Adopting a direction means replacing `DESIGN.md`, the `--larper-os-*`
tokens and the components. That is a separate, approved piece of work.
