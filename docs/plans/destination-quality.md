# Destination quality review

Written 2026-12-02, after "1st Ave Plumbing and Heating" was offered as a hobby shop (#158 fixes
that one rule). This asks whether it was a one-off. It was not: it is one visible case of several
structural gaps in how places become destinations.

## What was reviewed, and what it can't tell us

- The path a place takes: Overture extract (`workers/internal/places/overture_extract.sql`) ->
  loader filters (`places.go`, `closed.go`, `location.go`) -> taxonomy tagging
  (`workers/internal/taxonomy/`) -> the trust gate (`apps/api/src/quests/eligibility.ts`) ->
  scoring and MMR (`scoring.ts`, `ranker.ts`) -> reliability and curation signals.
- The data: `data/nyc.parquet` (Overture 2026-09-23.1), run through a Python port of the loader's
  tagging at confidence >= 0.7. **403,930 places read, 72,233 would load.** All counts below are
  from that file, read-only. They are the loaded set, not what prod holds or what users were
  offered. The one prod check run so far (the #158 SQL, 2 km around Union Square) found one
  place, so prod may be much cleaner than this file. Measure before spending effort (section 4).

## 1. Findings

Ordered by how much they are likely to matter.

### F1. A tag can fire from the name alone, under any category (1,213 loaded places, 1.7%)

Keyword rules only check the Overture *root* (`roots:` in `taxonomy.yaml`), not the kind of
place. So a keyword in a name creates a tag for anything under a leisure root, and rarity then
rewards the rare tag. Examples from the file:

| Place | Category | Tag it got | Why it is wrong |
|---|---|---|---|
| 24 Hour Fitness (x5) | gym | late-night | a chain gym is not a late-night quest |
| Red Bowl, Poke Bowl | restaurant | bowling | keyword "bowl" |
| Spa Diner | day spa | diner | |
| Cafe Botanica, Botanica Gift Shop | restaurant / gift shop | crystals | "botanica" |
| Port Authority Station Underground | arts | underground | |
| Pretty Moon Salon & Vintage Shop | hair salon | thrift | |
| Community gardens (many) | arts_and_entertainment | botanical | by design (keyword "community garden"), but keyword-only; confirm that is intended |

Also loaded by keyword in non-leisure roots: lifestyle_services 57, travel_and_transportation 59
(piers, parking, luggage storage, auto repair "24/7"), lodging 17.

### F2. Some categories feed a tag they don't belong in

- `junkyard` sits under `second_hand_store`, which fires `thrift`: **47 loaded** ("Ace Auto
  Salvage", "Bobs Auto salvage", "Bronx's Best Junk Removal", "J & J Recycling", "Junkyard Dogs").
- `historic_site` fires `historic` (weight 0.7): **3,881 loaded, 5.4% of everything**, and the
  sample is mostly buildings people live in: "Park Imperial", "The Millennia", "Avalon Cove", "The
  Fairfax", "Six Garfield", "923 Fifth Avenue", "155 Attorney Street". 334 are named like an
  address. These are National Register or landmark listings, not places to walk into.
- `park` fires for playgrounds: 799 loaded, most named "X Playground".
- `library` (701) includes university and medical libraries.

### F3. Nothing models "can I walk in?" (a product gap, not a bug)

The gate blocks categories by *what the place is* (medical, worship, schools...). It has no notion
of *whether a stranger can drop in*: residential historic buildings (F2), membership or class
venues (martial arts 1,056, dance studios 922, gyms), appointment-only services. These get offered
like a cafe.

### F4. Trust signals measure "does it exist", not "is it what it says"

- `confidence` is Overture's existence score. A wrong category can have 0.92 (the plumber did).
  The ranker's quality term loses at most 25% (`DEFAULT_WEIGHTS.quality`), about 7% at the 0.7
  floor, so it barely moves anything.
- Evidence the data already has is unused in scoring: website, phone, Instagram (`Candidate`
  carries them), and registry-style names. 1,750 loaded names end in Inc/LLC/Corp/Ltd; 11,634
  (16%) have no website. In the data these are where law offices and realtors filed as
  restaurants live ("... Realty Llc", "Law Office Of ...", "... Accounting Services Llc" were
  restaurants at 0.95).
- The loader throws away how a tag was earned (category, alternate or keyword): only the
  normalized vector is stored, so the ranker cannot trust a category tag more than a keyword one.

### F5. Rarity amplifies noise

30% of the score is rarity of the place's *rarest* tag. Rare tags are rare partly because they
are noisy (F1, F2). A mislabel with a rare tag therefore ranks *higher*, not lower: it is
"unusual around here" and matches a taste vector on that tag. This is why wrong places can reach
the top of a deck rather than sit at the bottom.

### F6. The checks that would catch this don't see real data

- The CI eval (`docs/eval/`) runs on a synthetic fixture. It cannot see a category problem.
- Skip reasons only move taste (`not_my_thing`); `bad_fit` curation and place reliability act on
  one place at a time. Nothing aggregates by category or tag to say "thrift keeps getting
  skipped as not-my-thing for places in category X".
- `QUEST_GATE_CLOSED_ON_ARRIVAL` is off by default.

### What is already good

Blocked categories, the closed-in-name and Wikipedia-entry rules, location-suspect, 50 m dedupe,
curated hours, and (after #158) name against category. The structure is sound; the gaps are at the
tagging layer and in what the ranker is allowed to trust.

## 2. Fixes, scoped

Size: S = under a day, one area. M = a few days, a few areas. Each fix names its tests.
"Approval" lists the live-system steps that need a go-ahead under CLAUDE.md.

| # | Fix | Size | Addresses | Where | Tests | Approval |
|---|---|---|---|---|---|---|
| A | Block `junkyard` (and auto salvage/recycling leaves) in the `facilities` group | S | F2 junkyard | `eligibility.ts`, `BLOCKED_CATEGORY_GROUPS` | spec per category, `trust-gate.db.spec.ts` | deploy; bump `DECK_CACHE_VERSION` |
| B | Keyword rules gated by category: a tag may declare `under:` (categories/roots it may fire from) or `not_under:`; default stays as today, then tighten tag by tag (late-night, bowling, diner, crystals, botanical, thrift first) | M | F1 | `taxonomy.yaml`, `taxonomy.go`, `taxonomy_test.go` | Go tests for each example in F1; a golden "must not tag" list | **place reload** (`oci-reload-places.sh`, live) |
| C | Record how each tag was earned (category / alternate / keyword), and let rarity count only category- or alternate-evidenced tags | M | F4, F5 | loader `places.go`, a migration (new column), `scoring.ts` | scoring spec, eval case | migration, reload, deploy |
| D | Historic: keep `historic` for places that are visitable (museum, house museum, named landmark with a landmark word, fort, lighthouse), stop firing it for bare `historic_site` buildings | M | F2, F3 | `taxonomy.yaml` categories, or a gate rule | data-driven list + tests from the 3,881 sample; needs a product call first (below) | reload |
| E | Listing-quality factor: a small multiplier for registry-style names with no website/phone/Instagram, applied in `scoring.ts` as quality already is | S | F4 | `scoring.ts`, `ranker.ts` | scoring spec | deploy |
| F | Walk-in classes: tag categories as walk-in / class-or-membership / appointment; gate or demote the latter | M | F3 | `eligibility.ts` (data-driven like `BLOCKED_CATEGORY_GROUPS`) | spec + eval | deploy; product call |
| G | Destination audit command: the checks in this document as a read-only script over the parquet (and, with approval, the DB): counts per tag by evidence kind, per leaf category, suspicious names, address-named places. Run it in CI against a committed small sample and on demand against the full file | S | F6 | `apps/api/src/ops/` or `workers/` | runs in CI | none for the parquet version |
| H | Per-category and per-tag feedback report from the data we already collect: skip reason, "was it open", "worth it" by leaf category and tag, so systematic problems show up without hand review | S | F6 | read-only report next to `funnel-report` | report spec | read-only prod queries |

Fix B and C change what is stored for every place, so each needs a reload and a deck-cache bump.
A, E, F, G, H are code and deploy only.

## 3. Suggested order

1. **H and G first (measure).** They tell us which of F1-F5 actually reach users, using prod
   data we already have, so the rest is ordered by evidence and not by this one file.
2. **A** now. It is one line of data, independent of everything else.
3. **B** for the worst tags, then widen. Pair with the reload so tags and gate stay in step.
4. **Product calls** for D and F (below), then build them.
5. **C and E** once the evidence-kind data exists, with an eval case that shows a mislabel no
   longer outranks a correct place.
6. Decide whether to turn `QUEST_GATE_CLOSED_ON_ARRIVAL` on by default.

## 4. Read-only prod measurements to approve first

None of these has been run. Each is a single `SELECT` in a read-only session on the Postgres
primary, same method as the #158 check, and writes nothing.

1. **What users were offered, by leaf category and tag:** count of `quests` rows by
   `places.categories[last]` and by tag, with the share accepted, checked in, skipped
   `not_my_thing`, skipped `closed`, and `worth_it` yes/meh/no. Shows where bad destinations
   concentrate.
2. **Loaded set composition in prod:** the F1-F3 counts above, but from `places` (how much of this
   file is actually loaded in the focus neighborhoods).
3. **Registry names and missing contact info among offered places.**

## 5. Product decisions needed

- **Historic sites that are buildings.** Keep them as quests, offer only named landmarks, or drop
  `historic` unless another category agrees? (F2, fix D)
- **Playgrounds** as park quests: keep, demote, or drop? (F2)
- **Class and membership venues** (martial arts, dance, gyms): offered as quests, demoted, or
  excluded? (F3, fix F)
- **Delis and bodegas** (2,402 loaded, the biggest single leaf after historic sites, pizza, coffee
  and parks): intended as quests, or noise the rarity term happens to tolerate?
- **Closed-on-arrival gate on by default?**

## 6. Limits of this review

- One file (NYC extract, 2026-09-23.1) and a Python port of the loader tagging. The port
  mirrors `taxonomy.go` (exact category match, alternates at 0.5, keywords under `roots`) but is
  not the Go code; counts may differ slightly from a real load.
- Not checked: the effect of the hand-verified hours, `place_reliability` and curation on real
  decks, because that needs prod data.
- "Looks wrong" was judged from names and categories; none of the samples was visited.
