# Repeat offers, and events offered as places

Written 2026-12-21. Approved the same day, with the commuter rule below. Goal: production stops offering a place again right
after its offer expires, and stops offering one-off or yearly events as places to visit any day.

The case: place 35044, "BC/EFA Broadway Flea Market" (a one-day event each September), was four of
the last four offers on one account. Each expired untouched.

## PR 1: rest a place after its offer expires

**Cause.** `expireStaleOffer` marks the offer `expired`; `recentlyDone` only looks at `skipped`
and `completed`. Ranking is deterministic, so the same place wins again.

**Rule.** An expired offer rests its place for 7 days. Rows are told apart like this:

| How the quest expired | Rests? | Told apart by |
|---|---|---|
| Offered, older than 20 h (untouched) | yes, from when it expired | no marker |
| Offered, younger than 20 h, person now over 5 km away (moved) | from the next New York day after it was offered, for 7 days from the offer | `reasons.expired = 'moved'` |
| Offer dropped by first-time onboarding | no | `reasons.expired = 'reseeded'` |
| Accepted, lapsed at 4 a.m. | no (as before) | `accepted_at` is set |

- A moved offer can come back later the same day. Resting it from the next day is for commuters,
  who expire every offer by moving and would otherwise see the same places daily.
- Old **and** far counts as untouched.
- Offer creation and expiry use the request's clock, so both sides of the day boundary agree.
- **Fallback.** Resting places are left out only while something else is left. If all that remains
  is resting, offer the one that has rested longest. Never an empty deck because of this rule.
  Skip and check-in exclusions work as before.
- **Demo account:** exempt. It is shared, and the nightly reset deletes its quests anyway.
- **Neutral:** no outbox event, no taste change, no place report. The rest is per person.
- **No migration** (`reasons` is jsonb; the API role can already update it). No deck-cache bump
  (exclusions apply after the cache). Rows already expired in the last 7 days rest at once.
- Files: `quests/transitions.ts` (the window), `quests/quests.service.ts`,
  `profile/profile.controller.ts` (the marker).

**Test:** `quests/expired-offer-rest.db.spec.ts`, including the BC/EFA case and a commuter over three days.

## PR 2: don't offer events

Decisions (approved): block holiday markets; keep offering unsure flea markets and fairs until
someone confirms they're yearly; leave pop-ups out (an open item on the pilot checklist). The
reviewed list is keyed by Overture id and goes in the PR in full. The rule blocks the quest and
the leads without waiting for a cached deck to expire, lets the one false match through, and
never takes back an accepted quest.

**As built** (`quests/event-places.ts`): 57 events and 5 holiday markets, 62 places, 38 of them
`open`. Against the counts below, "Thai Festival" moved to unsure (it is filed as a Thai
restaurant, so it is probably one by that name), and three art shows the name rule found were
added. The one false match of the name rule is "Williamstown Theatre Festival NYC Offices".
An unanswered offer at an event is taken back; an accepted quest is not.

Later additions, 13 listings of four places the name rule can't catch: Armory Show (2), Big
Apple Circus (4), Holiday Lights at the Bronx Zoo (1) and SoHo Trees (6). The list is now 63
events and 12 seasonal places, 75 listings.

**Why it can't be a reload.** In Overture 2026-12-16.0 the BC/EFA listing is `unvouched`. A load
skips it, and `retire.go` leaves already-loaded unvouched places alone. So the rule belongs in the
API trust gate (`eligibility.ts`), which covers rows already loaded. No reload, no migration;
bump `DECK_CACHE_VERSION`. `destination-quality.md` doesn't cover events.

**Data.** The current release, run through a Python copy of the loader's tagging and the gate's
category block: 98,566 places at confidence 0.7+ (70,245 `open`, the rest `unvouched`). This is
not the production database, which also holds older rows.

A draft name search found 234 candidates (133 `open`). I judged each by name and category;
nothing was visited or looked up.

| Verdict | All | `open` only | Meaning |
|---|---|---|---|
| Event | 55 | 30 | one-off or yearly |
| Seasonal | 5 | 5 | holiday markets and winter villages |
| Unsure | 54 | 19 | 38 are pop-ups; 16 are fairs, festivals or flea markets |
| False match | 120 | 79 | a permanent or weekly place |

**Likely false matches.** A rule on these words alone is wrong more often than right:
- flea (42 of 52 are weekly markets or stalls, such as Brooklyn Flea);
- bazaar (26 of 29 are shops and restaurants);
- "night market" (weekly series, or restaurants named for it);
- gala, carnival, expo, parade (delis, restaurants, parade grounds).

**Proposed rule**, in two parts:
1. A narrow name rule for new listings: art, book, zine, street or state fair; film, music, jazz,
   arts or theater festival; biennale; open studios; art show. Not under food and drink. On this
   data it matches 34: 33 look like real events, 1 is a festival's office.
2. A reviewed list of Overture ids for the rest (BC/EFA is one), with an allow list for mistakes.

Limit: events with no such word (Armory Show, SummerStage, Big Apple Circus) are only caught if
listed by id. Weekly markets stay.

**Test** (`eligibility.spec.ts` and `trust-gate.db.spec.ts`): "BC/EFA Broadway Flea Market", with
its real id and categories and `unvouched`-era data (confidence 0.77), is not eligible. "Brooklyn
Flea" (same categories) still is.

### Sample of 50

Random, seed 35044, from the 234. E = event, S = seasonal, U = unsure, K = keep (false match).

| # | Name | Category | Matched on | Verdict |
|---|---|---|---|---|
| 1 | Affordable Art Fair | art_gallery | fair | E |
| 2 | Carroll Park Fair | flea_market | fair | E |
| 3 | Golden Door International Film Festival | movie_theater | festival | E |
| 4 | Ny Art Book Fair | bookstore | fair | E |
| 5 | Peterstown Cultural Festival / Festa Di San Vito | music_venue | festival | E |
| 6 | Pride of Brooklyn Homebrew Festival | beer_garden | festival | E |
| 7 | Queens Beer Festival | beer_bar | festival | E |
| 8 | St Patricks Forest Ave parade | nursery_and_gardening_store | parade | E |
| 9 | Winter Lantern Festival | music_venue | festival | E |
| 10 | Columbus Circle Holiday Market | public_market | holiday market | S |
| 11 | Festival Chamber Music | music_venue | festival | U |
| 12 | JAŸ-Z 30 Downtown Manhattan Pop-Up | nursery_and_gardening_store | pop up | U |
| 13 | Jacobs Pillow Dance Festival | dance_studio | festival | U |
| 14 | Main Memorial Park Flea Market | shopping | flea | U |
| 15 | Montclair Pop-Up | gift_shop | pop up | U |
| 16 | NY Indonesian Food Bazaar | music_venue | bazaar | U |
| 17 | Organic Avenue Pop Up | vegan_restaurant | pop up | U |
| 18 | Organic Avenue Pop Up | vegan_restaurant | pop up | U |
| 19 | Pure Grit Bbq Pop Up | vegan_restaurant | pop up | U |
| 20 | Self Portrait Popup | camera_and_photography_store | pop up | U |
| 21 | So Sarap Nyc Pop-Up | filipino_restaurant | pop up | U |
| 22 | Tomodachi Coffee Pop-Up | coffee_shop | pop up | U |
| 23 | Bagel Bazaar | bagel_shop | bazaar | K |
| 24 | Baystreet Bazaar Inc | farmers_market | bazaar | K |
| 25 | Bazaar New York | fashion_boutique | bazaar | K |
| 26 | Bazaar Perfumes | cosmetics_and_fragrance_store | bazaar | K |
| 27 | Brooklyn Flea Indoor Market (Dumbo) | flea_market | flea | K |
| 28 | Carnival House Chinese Restaurant | chinese_restaurant | carnival | K |
| 29 | Chelsea Flea | flea_market | flea | K |
| 30 | Chicken Fair | barbecue_restaurant | fair | K |
| 31 | Chicken Festival Rotisserie | south_american_restaurant | festival | K |
| 32 | Chor Bazaar | indian_restaurant | bazaar | K |
| 33 | Expo Cafe | cafe | expo | K |
| 34 | Flea Food Under the Archway | food_court | flea | K |
| 35 | Indoor Flea Market | flea_market | flea | K |
| 36 | Ittadi Bazaar Halal Food Market | specialty_foods_store | bazaar | K |
| 37 | Jersey City Night Market | night_market | night market | K |
| 38 | Ludlow Flea | flea_market | flea | K |
| 39 | Melange Food Fair | mediterranean_restaurant | fair | K |
| 40 | New Bangla Bazaar and Grocery | specialty_foods_store | bazaar | K |
| 41 | Night Market BBQ | barbecue_restaurant | night market | K |
| 42 | Omega Art Expo Inc | art_gallery | expo | K |
| 43 | PopUp Bagels | bagel_shop | pop up | K |
| 44 | PopUp Bagels | bagel_shop | pop up | K |
| 45 | PopUp Bagels | bagel_shop | pop up | K |
| 46 | Riis Park Beach Bazaar | beach | bazaar | K |
| 47 | Roosevelt Avenue Flea Market | discount_store | flea | K |
| 48 | Sunday Gravy @ Brooklyn Flea Market | italian_restaurant | flea | K |
| 49 | Today Flea Market | flea_market | flea | K |
| 50 | Vegan Street Fair Grand Bazaar | vegan_restaurant | fair | K |
