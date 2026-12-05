# Six design directions (December 2026)

A prototype round, not a decision. All six live on the dev-only route `/lab/directions`
(404 in production), each showing the same five screens at 390px: quest card, deck,
check-in, journal entry and profile. Every place, person and note is sample content.
They start from a blank page: none of them uses `larper-os.css` or its tokens.

Banned in all six: neo-brutalism (black outlines on everything, hard offset shadows, flat
saturated blocks, chunky display faces, bordered sticker labels), purple gradients, Inter,
Jersey 20, AI imagery, and any copyrighted character, meme, streamer emote, game UI or logo.
Every sticker, emote and object is drawn for this round. Photos are gray "place photo" slots.

## From your taste

### A1. Desk accessory

Larper as a calm little desktop that lives in your pocket. The quest arrives as a single
window with soft, blurred depth and a hairline frame, never a black outline. The deck is a
stack of those windows, the journal is a folder you open, and a check-in is a conversation in
glossy speech bubbles, like the "on it!" exchange you liked. Around the edges sit small
original objects from the 2000s (a flip phone, a burned CD, a virtual pet egg) and kaomoji,
thrown in the way heyclicky throws in references: recognizable, never the point. It fits
because a quest is literally a small task popping up on your day. **Type:** Figtree for
everything you read, Silkscreen only for tiny window-title labels. **Palette:** dot-grid
off-white `#f4f3ef`, window white, graphite text `#24262b`, an aqua-glass accent `#2f7fd8`
for the one action, bubble peach `#ffd7b0`.

### A2. Strawpage

Two speeds. The quest flow (card, deck, check-in) stays clean and quiet so it works one-handed
on a sidewalk. The profile and journal are yours to mess up: a dense collage of hand-drawn
frames, pixel badges, taped place photos, a "currently" box, a guestbook of reactions, the
way a strawpage or old personal site feels made by a person. It fits because Larper's journal
is a record of your own odd taste, and taste wants a room to show off in. **Type:** Hanken
Grotesk for the flow, Gaegu (hand lettering) and DotGothic16 (pixel) only in the collage.
**Palette:** chartreuse `#d4ec5a` on deep moss `#1f3a2b`, with lilac `#cdb8f2` and tomato
`#e2553c` as odd accents, on a scanned-paper cream `#f3eedf`.

### A3. Folio

Each place reads as a small magazine feature: a big serif headline, a deck line, a byline
("picked for you, Thursday"), drop cap, pull quote from your own check-in note. Borrowed from a
botanical folio: every place sits on a plate of the same proportions, so your journal becomes
a bound series you can flip through. It fits because Larper's whole claim is taste and
specificity, which is what a good city column does. **Type:** Newsreader (display and text,
with its italics doing the emphasis) and Public Sans for small labels. **Palette:**
newsprint `#f5f0e6`, ink `#1c1a17`, one spot colour, vermilion `#c43d22`, and a faded
sepia `#7a6a55` for captions.

## My own

### B1. After hours (night city)

New York after dark, where the interesting places show themselves with one neon sign in a
window. The UI is dark asphalt with exactly one lit sign per screen: the quest's name as a
lit tube, the check-in as the sign flickering on, closed places as a sign that's switched off.
Everything else is quiet, low-glare and big. It fits because the places Larper sends you to
are the ones with a sign and no website. Honest risk: dark UI is weaker in direct sunlight,
so text sits at 12:1 or better and the sign is never the only carrier of meaning. **Type:**
Yellowtail for the lit sign only, IBM Plex Sans Condensed for the interface. **Palette:**
asphalt `#101215`, wet-street gray `#1b1f24`, tube red `#ff6b5b`, tube cyan `#7af0ff`,
sodium amber `#ffb547`.

### B2. Glass (fully modern)

The city is the interface. A full-bleed map or photo fills the screen and the UI floats on it
as a few frosted panels that blur what's behind them, so you never lose where you are. The deck
is a vertical snap feed: one place owns the whole screen at a time, actions stacked on the
right. The glass is functional, not decoration: it is how the UI stays on top of the map
without hiding it. It fits because Larper is used outdoors, mid-walk, glancing between screen
and street. **Type:** Schibsted Grotesk for UI, Geist Mono for distances and times only. **Palette:**
map stone `#d9dcd6`, glass white at 72%, ink `#0e1116`, signal green `#00a86b` for "go".

### B3. Stub

Every quest is a ticket. You get a stub with a serial number, a perforated tear-off, a
barcode; checking in stamps it with a rubber stamp, and the journal is a shoebox of torn
stubs and thermal receipts that slowly fade. Borrowed from a boarding pass: the stub has
labeled segments with tabular figures, and the deck works like a departures board ranked by
how soon a place closes. It fits because a side quest is an admission to something small,
and people keep ticket stubs. **Type:** Archivo (semi-condensed widths) for headlines and
labels, IBM Plex Mono for the receipt and serials (real data, not a costume), Libre Barcode
39 Text for the barcode. **Palette:** thermal white `#fbfaf6`, receipt gray `#55524c`,
stamp red `#c8312f`, carbon blue `#2a4a9b`, on a cool steel counter `#cfd6da`.

## Emotes

Each direction has its own original set of four reactions, used in a check-in note with
`:keyword:` syntax (`:made-it:`, `:worth-it:`, `:closed:`, plus one of its own). A1 and A2 are
pixel art, A3 is ink marks, B1 is neon tubes, B2 is glass glyphs, B3 is rubber stamps.

## Critique pass

Each direction got an independent design review (impeccable critique, Assessment A) and a
detector run against the rendered 390px page. Fixed from that round:

- **All:** journals show the note exactly as written, emotes included (some had tidied it
  into nicer prose, which claims words the person didn't write). Reaction buttons name
  themselves once for screen readers. One sample reason that just repeated the walk time now
  says something new.
- **A1:** the glossy button's highlight dropped white-on-blue below AA; toned down. Kaomoji
  that carried words fell below AA; darker now, decorative ones hidden from screen readers.
  The objects now mean something (the flip phone holds the new quest, the CD is your saved
  places, the pet is fed by check-ins). Date moved out of the 11px pixel face. Check-in has a
  note field instead of a gap. Window hairlines raised so they hold in glare.
- **A2:** the profile had drifted toward neo-brutalism (flat bevelled badge blocks, a lilac
  counter block, everything boxed). Badges became highlighter-marked handwriting; the counter
  is a taped paper scrap. The journal collage was absolutely positioned and would break on a
  longer note; it is in normal flow now. "Guestbook" implied a social feature Larper doesn't
  have; it is "my reactions". Selected states got a moss ring and bold label for sunlight.
- **A3:** the selected mark was 1.1:1 against the paper; it inverts to ink now. One numbering
  series (plates are earned when you check in). Plain action labels ("check in here", "you"),
  lowercase labels, no eyebrow dateline, profile name set roman.
- **B1:** the clock said 11:48 pm next to "closes 9pm"; it says 7:48 pm. "Off" signs were 2:1
  and the only label on the wall; now above 4:1. Signs use a real short name instead of the
  first word ("The", "Old"). No glow on the button; the sign's glow is the brief.
- **B2:** your position was hidden under the sheet; the route now sits above it. The deck's
  heart/share/skip rail was a borrowed video-feed pattern; it is a labelled "not today /
  start walking" pair. One "go" green. Glass gets a hairline and turns solid under reduced
  transparency, more contrast, or no blur support. Geist swapped for Schibsted Grotesk.
- **B3:** stamps carried 4–8px lettering; they are glyph-first now. The deck claimed "ranked
  by closing time" while ordered by day; it says what it does. Neighborhood chips were
  outlined sticker labels at 3.9:1; they are a list on paper. Mono only for real data.

Detector findings left on purpose: "cream palette" reads the app's own `body` behind the
lab, not these screens; the neon sign glow is the direction's subject; the street map is a
drawn placeholder for the real map.
