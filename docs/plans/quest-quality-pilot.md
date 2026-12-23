# Quest quality for the pilot

Written 2026-12-22. **Plan and measurements only.** The decisions are at the end. Goal: pilot quests that
are varied, still open, and somewhere you'd want to go.

This continues [destination-quality.md](destination-quality.md) and doesn't redo it. Its fixes A, B,
D and G are merged. This plan covers what it left open (its F4 and F5) and what production showed on
2026-12-22: three of four fresh quests were hand-pulled noodles, a shop closed since 2020 was a top
lead, and so was a Herbalife club.

## Product rule

**Popular places are allowed. Niche ones are emphasized. Never block a place just for being well known.**

A place is blocked for being closed, junk or a bad fit, never for being famous.

## Summary

| Problem | Measured | Proposed fix | Result on the same grid |
|---|---|---|---|
| Noodles keep winning | 14 of 180 quests; the winners' tags count one interest up to three times | count one interest once | 3 of 180 |
| Same kind day after day | 47% of days repeat yesterday's kind | rest a kind for 3 days | 2% |
| Listings with no evidence they're open | 200 of 720 picks carry a placeholder confidence; 6% of such food places match a city inspection, against 75% of the best-evidenced | don't offer them | none of that value left; **closed places with another value remain** |
| Junk | 17 of 720 picks | block by name | 0 of 720 |
| Nothing is hand-checked | 0 places have a verdict in production | check about 104 places downtown first | 93% of days could have a checked quest |

**Also found:** production still runs the old place tags. #185 and #188 are merged but not loaded.
Loading them changes 20 of the 180 quests with no new code.

## How it was measured

- 30 spots x 6 tastes = 180 quests and 540 leads. Every pick is in
  [picks.md](../eval/quest-quality/picks.md); scripts and method are
  [beside it](../eval/quest-quality/README.md).
- It uses the API's own ranking code and `ops/eval-snapshot`. On a sample of 36 of the 180 decks it
  gave exactly what the repo's eval gives.
- "Before" is production's place set rebuilt locally: 91,096 places in both, and 79,553 offerable
  against 79,544 in production.
- It reproduces the report: noodles for the demo taste in Hell's Kitchen, Chinatown and Flushing, and
  the Herbalife club in Bushwick.

**Limits.** The tastes are synthetic. Nobody visited any place. Junk was judged from names. "Closed"
could only be tested on food places.

## 1. What wins today

| Kind | Quests of 180 | | Kind | Quests of 180 |
|---|---|---|---|---|
| tea | 30 | | meditation | 13 |
| secondhand | 18 | | crafts | 11 |
| japanese | 15 | | stage (music, comedy, theater) | 11 |
| noodles | 14 | | wine bar | 10 |
| art | 14 | | outdoors | 8 |
| cocktail bar | 13 | | everything else | 23 |

Each taste has its own rut: Sweets and tea gets tea at 24 of 30 spots, Digger gets secondhand at 18,
Food gets Japanese at 15, Outdoors gets a meditation center at 13.

## 2. Overlapping tags

**Yes, one interest is counted several times.** The cosine divides by length, so three tags give about
1.7 times the match of one, not three times. That is enough to win. Three causes:

- **A category and its parent both fire.** Every pizza place is also italian and european. Every
  live-music place is also theater. 80% of antique shops are also thrift.
- **A name keyword and a category both fire.**
- **Overture files hand-pulled noodle shops under `ramen_restaurant`**, so 10 of 12 are tagged ramen.

The overlaps that matter most, because people can like both tags. Counts are the 48,136 offerable places
near the 30 spots, from `overlap.cjs`:

| Tags | Places with both | Share of the rarer tag |
|---|---|---|
| european + pizza-slice | 2,191 | 100% |
| antiques + thrift | 297 | 80% |
| karaoke + live-music | 79 | 89% |
| noodles + ramen | 63 | 25% |
| flea-market + thrift | 42 | 86% |
| omakase-counter + sushi | 48 | 76% |
| jazz + live-music | 43 | 54% |
| art-supply + hobby-shop | 44 | 24% |
| hand-pulled-noodles + noodles, or + ramen | 10 | 83% |

**Fix.** Put every tag in one *kind* (draft: [kinds.cjs](../eval/quest-quality/kinds.cjs), 24 kinds;
a tag in none is its own). For each place, a kind counts once, by the tag the person likes most. The
result may never exceed today's match.

- **Why the cap.** Without it, pizza places became full matches for "natural wine, small plates",
  because that card lists european: 12 Italian or pizza quests instead of 2.
- **Cost.** It needs only the place's tags and the match the query already returns, so there is no
  reload and no migration.

**What it doesn't fix.** Food is still Japanese at 17 of 30 spots and Sweets and tea is still tea at
22. Those people like few kinds, so only variety helps.

### Why two accounts got the same Midtown quest

The demo account and an account with many more liked cards got the same noodle shop two minutes apart.
Both causes are real:

- **The profiles overlap more than they look.** They share six of the demo's seven cards. Their cosine
  is 0.58.
- **The triple count decided it.** For the broader account, each noodle tag was among its *weakest*
  likes. Together they beat its strongest single likes. The rebuild gives the two production scores to
  within 0.001 (0.682 and 0.647). With the fix the two accounts get different quests there.
- **Liking many cards does weaken taste.** In 60 random tastes at Times Square, two people who each
  liked 3 cards shared a quest 11% of the time. With 14 cards it was 64%, and distance and rarity
  decide. The fix doesn't solve that. Variety helps, because each person's history differs.

## 3. Variety

**Rule.** The day's quest skips any kind the person was offered in the last 3 days, however that quest
ended. If their interests can't fill 3 days, the oldest day is forgiven first, then the next. If
nothing is left, they get the best place. Leads are not filtered. The demo account is exempt, as it is
from resting.

Seven days at each of the 30 spots:

| | Same kind as yesterday | Same as any of the last 3 days | Kinds in 7 days |
|---|---|---|---|
| Today | 47% | 66% | 3.1 |
| Other fixes, no variety | 45% | 66% | 3.0 |
| Variety, 2 days | 2% | 57% | 3.7 |
| **Variety, 3 days** | **2%** | **29%** | **3.9** |
| Variety, 5 days | 2% | 29% | 4.3 |

- **Cost.** The average score falls about 4% (0.584 to 0.559).
- **People who liked one card** still repeat on 59% of days (72% today). They have nowhere else to go.
- No migration: it reads the person's recent quests and those places' tags.

## 4. Closed places

**What the data says about Obscura.** One Foursquare record, refreshed in September 2026, marked open.
Its confidence is 0.9199122. That exact value sits on 18,499 of the 79,552 offerable places (23%), from
every main source, and is the same in the September and December releases. It appears to mean "an open
signal and nothing else" (inferred: Overture doesn't say so).

To test signals, food places near the 30 spots were matched by name to the city's restaurant
inspections. No match doesn't prove a place closed: the state inspects many delis, and names differ.
Even the best group only reaches 75%.

| Confidence | Food places | Match an inspection |
|---|---|---|
| 0.97 and up | 10,040 | 75% |
| 0.90 to 0.97, without the placeholder | 3,277 | 36% |
| **exactly 0.9199122** | **4,666** | **6%** (Foursquare only: 2%) |
| 0.80 to 0.90 | 1,398 | 23% |
| 0.70 to 0.80 | 1,282 | 15% |

| Option | Catches Obscura? | Drops, of 79,552 | Inspected food places lost | Verdict |
|---|---|---|---|---|
| **Drop the placeholder value** | **yes** | **18,499** | **2.8%** | **do this** |
| Drop all Foursquare-only listings | yes | 11,113 | 5.9% | worse on both counts |
| Raise the floor to 0.93 (a setting, no code) | yes | 34,810 | 9.5% | too blunt; some tastes run out in the outer boroughs |
| Raise the floor to 0.97 | yes | 46,159 | 20.7% | no |
| Check websites | no: its site forwards to a live online shop | 81 of the 449 winning places with a site look dead | not measured | useful for the hand-check list |
| City inspections (#186) | no: food only | – | – | good second signal for food |
| City licences, storefront vacancy filings | no: no licence record, and the address was never reported vacant | – | – | no |
| Someone reports it closed | only after a wasted trip | – | – | already live |

Dead websites do mean something. In a sample of 900 food places, those whose site no longer resolves
matched an inspection 19% of the time, against 64% for working sites.

**This does not remove every closed place.** The rule only drops listings with the placeholder value.
Two leads that survive it have been closed for more than ten years:

| | Closed | Confidence | Evidence behind it |
|---|---|---|---|
| Bleecker Bob's Golden Oldies, 118 W 3rd St | 2013 | 0.896 (0.437 a month earlier) | one Meta page, which Meta itself scores 0.55; no open or closed signal |
| Life Cafe - East Village, 343 E 10th St | 2011 | 0.857 | one Meta page, scored 0.38 by Meta; Overture's own signal says "open" |

Both are old Facebook pages nobody took down. A rule on Meta's own score, below 0.6 and with no other
source, would catch both. It would also drop 4,324 places and 3.9% of the inspected food places, which
is worse than the placeholder rule for a quarter of the listings. So both are blocked by id, and only
hand checks find the rest.

**Cost.** For shops, museums and parks the loss can't be measured this way, and some real places will
go. An exception list, and later a hand check, brings them back. Decks stay full at all 30 spots, but
some tastes get thin: secondhand and records in Washington Heights drops from 5 matches to 1.

## 5. Hand-checked quests

**Worth doing, but not switched on yet.** Production has no hand-checked places, so today the rule
would mean no quests at all.

The test: check the best few places for each of the 18 taste cards, assume 70% turn out good, then give
40 people one quest a day for 14 days, with variety on.

| Area | 4 per card | 6 per card | 8 per card |
|---|---|---|---|
| **East Village + Union Sq + Greenwich Village** | 68 places, 79% of days | **104 places, 93%** | 138 places, 99% |
| Lower East Side + Chinatown + SoHo | 69, 83% | 102, 93% | 134, 98% |
| Midtown + Hell's Kitchen | 71, 80% | 107, 89% | 142, 96% |
| Williamsburg | 68, 87% | 95, 93% | 119, 96% |
| Flushing | 64, 88% | 92, 97% | 110, 98% |
| Bushwick | 60, 84% | 83, 91% | 107, 96% |

- **Start with the first area.** The three neighborhoods share places, and they are the only ones the
  curation page covers.
- **Time (assumed, not measured):** about 4 minutes each at a desk (site, Instagram, a phone call when
  unsure) is **7 hours for 104 places**, or 9 for 138. In person at about 8 minutes each with walking,
  14 hours. Time the first ten and correct this.
- **If only half turn out good,** 104 checks cover 80% of days, not 93%.
- **Trade-off:** the average match falls about 16%, because the pool is smaller.
- **Order the checks by card.** The curation page ranks without taste, so it would not give this
  coverage. A list of the 138, in two rounds, was exported to `pilot/checklist-downtown.csv`.
- Verdicts expire after 90 days, which covers a pilot.

**Rule.** Behind a flag, per neighborhood. Inside a checked area only `great` or `verified` places can
be the quest; everything else is a lead. What happens outside a checked area is a decision below.

## 6. Junk

A name rule beside the existing trade-name rule. It would block 155 of the 78,516 places that
pass the gate today:

| What | Places | Examples |
|---|---|---|
| Nutrition and Herbalife clubs, filed as juice bars, cafes and tea rooms | 60 | Club Empire Nutrition Herbalife, Mama Delias Club Herbalife |
| Nail, hair, barber and beauty salons, filed as fragrance shops | 58 | Mochi Nail (tagged mochi), Jazz Beauty Salon (jazz) |
| Smoke, vape and cannabis shops | 16 | Harlem Smoke Shop (candy) |
| Massage, including one filed as a sauna that won a Midtown quest | 6 | Nuru Massage NYC, California Massage (Italian) |
| Labels and wrong places | 7 | Nyc Tri-State Area (park), a Statue of Liberty in Midtown, Mount Sinai Doctors (wine bar) |
| Skin and laser clinics | 4 | Mochi Aesthetics Clinic (mochi) |
| Liquor stores filed as wine bars | 3 | 5 Star Wine & Liquor |
| Delivery-only kitchens | 1 | Yaso Virtual Kitchen |

Left alone, because the same words appear in good places: "Inc" and "LLC" (1,960), "99 cent" (mostly
pizza), catering, dance and martial arts schools, delis that sell liquor. "Mount Sinai" as a term would
have dropped a farmers market, so that listing is blocked by name.

## Before and after

The full table is [picks.md](../eval/quest-quality/picks.md). Each step's effect on the 180 quests:

| Step | Quests changed | Junk in 720 picks | Placeholder listings in 720 picks |
|---|---|---|---|
| Production today | – | 17 | 200 |
| Load the tags already on `main` | 20 | 17 | 195 |
| Block junk names | 4 | 0 | 196 |
| Drop placeholder listings | 50 | 0 | 0 |
| Count one interest once | 45 | 0 | 0 |

For the demo taste:

| Spot | Quest before | Quest after |
|---|---|---|
| Midtown, Bryant Park | Main Noodle House | Winnie's Jazz Bar |
| Hell's Kitchen | Tasty Hand-Pulled Noodles II | Sir Henry's |
| Flushing | DunHuang Lanzhou Beef Noodle | Premium Matcha Cafe Maiko |
| Chinatown | 1915 Lanzhou Hand Pulled Noodles | the same (now 1 of 30, not 6) |
| Bushwick | Club Empire Nutrition Herbalife | The Tea Factory |

Some weak picks remain: "I Like Sit Down Comedy, Llc", "805 NOODLE INC", and wine shops filed as wine
bars. That is what hand-checking is for.

## Order

Small PRs, each with tests and each waiting for your review. Every deploy or reload needs its own approval.

| # | Change | Size | Where | Live step |
|---|---|---|---|---|
| 1 | Block junk names | S | `quests/eligibility.ts` | API deploy |
| 2 | Don't offer placeholder-confidence listings, with an exception list | S | `quests/eligibility.ts` | with 1 |
| 3 | Count one interest once: a `kinds.ts` and a cap in `ranker.ts` | S | `quests/ranker.ts`; a test that every taxonomy tag has a kind | with 1 |
| 4 | Rest a kind for 3 days | M | `quests/quests.service.ts` | API deploy |
| – | Load the tags from #185 and #188 | none | no code | ingest deploy, then a place reload |
| 5 | List places by taste card on the curation page | S | `curation/`, web page | API and web deploy |
| 6 | Hand-checked quests, behind a flag, on for downtown once about 104 are checked | M | `quests/`, `curation/` | API deploy, then the flag |

- 1 to 3 go first: they remove the worst picks, need no reload, and share one deploy. Each changes which
  places are offered, so `DECK_CACHE_VERSION` is bumped.
- Checking places can start now from the exported list. It doesn't wait for any PR.
- #186 (inspections) is worth reviving after 2: a recent inspection could bring a placeholder listing
  back. Its migration is numbered 0027, which `main` has since used, so it needs a new number.

## Decisions

Made on 2026-12-22:

1. **Placeholder listings** go from quests and leads. First, the good ones are rescued into an exception
   list. That list comes from every placeholder place that reached a top 4 in the grid, or a top 8 for
   any card downtown (`rescue.cjs`): 221 places.
2. **Variety** is 3 days, for the quest only.
3. **Outside the checked area** people get a normal unchecked quest.
4. **The pilot starts downtown:** East Village, Union Square, Greenwich Village.
5. **Popular places** are allowed and niche ones are emphasized (the product rule at the top).

**A cost of counting once.** Tannen's Magic, an open magic shop, was the Digger quest at Bryant Park and
falls out of the top 4. The placeholder rule didn't do that: its confidence is 0.990. It matched on two
tags of one kind (art-supply and hobby-shop). Counted once, it ties with places that have one of them,
and a slightly closer fabric listing wins by 0.006. The deck then skips Tannen's as too similar.
