# Bring back good places the tag reload hid

Written 2026-12-24. **Plan and measurements only; nothing is built.** Production was only read.

## What happened

The reload on 2026-12-24 hid 7,511 of 86,866 visible places because they no longer earn a tag. 4,816 were
tagged only `historic`, which #188 meant to remove. **The other 2,695** lost their tag mostly because
Overture 2026-12-16.0 files them under another category. Among them: the High Line, Astoria Park, six
Broadway theatres, Villa Mosconi and Farrell's.

Hidden rows keep their old categories and tags, so this can be undone by rule.

## The rule

**The first idea is right but too narrow.** "Keep the old tag when the new category is a broader version of the
old one" returns 557, and misses the High Line, Al Hirschfeld Theatre, Villa Mosconi, Pies 'n Thighs, Farrell's
and Ars Nova. Overture mostly moved places sideways: Italian restaurant to salad bar, theatre to theatrical
production, park to "arts and entertainment".

Recommended: keep the old tag when Overture still lists the place as open, the old category still earns a tag
under today's rules, and either holds:

- **A. Broader or blank.** The new category is a parent of the old one, or there is none.
- **B. Same kind of place, vaguer words.** A short reviewed table:

| Old category | New category that keeps the old tag |
|---|---|
| anything under food and drink | restaurant, American, Asian, Asian fusion, pan-Asian or fusion restaurant, bar, bar and grill, buffet, salad bar, comfort food, soup, health food, cafeteria |
| theatre, performing arts or comedy venue | theatrical production, if the name says theater, theatre or playhouse; arts and entertainment |
| music venue, dance club, comedy club, jazz club, karaoke | bar, bar and grill |
| park | public plaza, nature reserve, arts and entertainment |
| dance studio | art school, arts and entertainment |
| library, cultural center | social or community service, arts and entertainment |
| second-hand store | clothing store |
| Hindu, Buddhist or Sikh temple | religious organization |

Everything else stays hidden: another kind of place (a park now filed as a doctor's office), fast food, grocery
stores, clothing "boutiques", and names like "Kurry Bowl" that #185 removed on purpose.

**Tried and dropped: "the name still says it"** (a "Sushi" in the name keeps `sushi`). It added only 58
offerable places, and many were wrong: an apartment block called I Rector Park, pizza delivery chains, a bakery supplier.

### How it would work

The loader compares the new category with the one stored in the database. If the rule holds, it leaves the stored
categories alone, recomputes the tags from them with today's rules, and refreshes the name, confidence and links.
Closed and suspect checks still apply. No migration.

A new database has no old categories to compare, so it would not get these places. A restored backup would.

## 1. How many come back

| | Hidden | Come back | Of those, can be offered |
|---|---|---|---|
| Citywide | 2,695 | **1,138** | **787** |
| East Village | 52 | 30 | 20 |
| Greenwich Village | 35 | 15 | 9 |
| Union Square | 16 | 6 | 3 |
| All three (borders overlap) | 101 | **50** | **32** |

The parent-only rule alone returns 557, 392 of them offerable. The app can offer 55,219 places citywide
and 2,148 downtown today. "Can be offered" means passing the API's own checks. The 351 others would stay out
of quests, nearly all because they carry Overture's default score or a low one.

**The rule checks the category, not whether a place is still open.** A few it returns are probably closed. Before
the PR is ready, the 32 downtown places and the well-known ones get a web check, and closed ones go on the block list.

### Downtown, offerable

Father Demo Square, Emily, The Half Pint, Wicked Willy's, (le) poisson rouge, Villa Mosconi, Felix Empanadas,
Meryenda, Space Mabi, Puebla Mexican Food, DBA, Boilermaker, Thequeennyc, University Floral Design, Laut,
Melt Shop, Lou Yau Kee, Little Uluh, Professor Thom's, Shoolbred's, Poetry Project, The Cloister Cafe, Joe's Rice
Roll, New York Theatre Workshop, Stillwater, Sobakoh, The Immigrant, Movement Research, Trash and Vaudeville,
Vamos Sembrar Garden, Go Zen, McCarthy Square.

## 2. Two random samples

### 30 that come back

| Place | Was | Now | Tag kept |
|---|---|---|---|
| Witch Topokki (All You Can Eat Korean) | Korean | buffet | korean |
| Laut | Malaysian | Asian | southeast-asian |
| Faarzi Himalayan Bar and Grill | Nepalese | bar | south-asian |
| Salt & Bone Smokehouse | barbecue | American | bbq-southern |
| Fish & Chicks | tiki bar | restaurant | tiki |
| Trash and Vaudeville | second-hand clothes | clothing | thrift |
| DS and Durga | fragrance | shopping | fragrance |
| Red Hook Roxx | pub | bar | pub |
| Sushi House | sushi | pan-Asian | japanese, sushi |
| La Parada Restaurant | Latin American | restaurant | latin-american |
| The Analog Stationer | arts and crafts | none | art-supply |
| Rooster La Capital | food truck | restaurant | street-food |
| Saint Vitus Bar | music venue | bar | live-music, theater |
| Sommwhere | gallery | arts and entertainment | gallery |
| The Picnic Basket | sandwich shop | restaurant | deli |
| Eterna Primavera (Orange, NJ) | Spanish | restaurant | european |
| The Oracle Shop | boutique | shopping | boutique |
| Paddy's Field | park | arts and entertainment | park |
| El Cuscatleco | Salvadoran | bar | latin-american |
| Golden Chinese Gourmet 133 | Chinese | restaurant | chinese |
| Rainbow Florist | florist | flowers and gifts | plants |
| Sports bar el catracho 504 | French | bar | european |
| American Beauty NYC (not offerable) | music venue | bar | live-music, theater |
| Kafe Bar & Restaurant | coffee shop | American | cafe |
| Pura Vida, Dumbo | cafe | restaurant | cafe |
| Uptown Veg & Juice Bar | vegetarian | restaurant | vegan |
| Blue Smoke | barbecue | American | bbq-southern |
| Fool's Gold Mens Market | farmers market | none | market |
| Lily's | Chinese | Asian | chinese |
| Paper Lantern | Chinese | Asian fusion | chinese |

My read, from names only: the tag looks wrong for four (Fish & Chicks, el catracho, Fool's Gold, Trash and
Vaudeville), and Rainbow Florist is probably a bouquet shop. Those old tags were already wrong before the reload.

### 30 that stay hidden

| Place | Was | Now |
|---|---|---|
| Goods For The Study | bookstore | office supplies |
| Bowl Burger Bistro | burgers (tagged bowling) | burgers |
| Cafe Erzulie | cafe | event planning |
| Living Room Sushi & Steakhouse | sushi | steakhouse |
| NYC Arts Cypher | gallery | community service |
| LetsPlayTagSales | second-hand | discount store |
| Atlantic Anchor | fish and chips | burgers |
| Sanford L. Smith + Associates | gallery | event planning |
| Garage Sale Vintage | bar (tagged thrift) | bar |
| Tuff City | records | record label |
| Kurry Bowl | restaurant (tagged bowling) | restaurant |
| Bounce Luggage Storage 24/7 | luggage storage | luggage storage |
| La Di Da Dee | boutique | women's clothing |
| Chai Street & Co. | garden store | pop-up store |
| Michele Casadei Massari | Italian | food consultant |
| Carreon Grocery Deli | bakery | grocery |
| Savvy Car Wash | arcade | auto detailing |
| Kritiko Spiti Omonia | music venue | community service |
| Sam Ashby | comedy club | event planning |
| Mado Japanese Restaurant | Japanese | grocery |
| Edible Arrangements | dessert | flowers and gifts |
| M&D fashion | boutique | clothing |
| Antillana SuperFood Marketplace | specialty food | grocery |
| Community Green Market | specialty food | grocery |
| Kaleidoscope Gallery | gallery | flowers and gifts |
| CAMP | toys | children's clothing |
| Bimmy's | diner | caterer |
| Taco Bell | tacos | fast food |
| Square Design | gallery | design service |
| Bubble's beer garden | beer garden | arts and entertainment |

My read: about five look like real losses (Goods For The Study, Cafe Erzulie, Living Room Sushi, Mado, Bubble's).

## 3. Good places still missed

"Well known" was measured: hidden names were matched to Wikidata entries within 400 m. Niche ones come from
reading the downtown list and scanning the rest by name, so some are surely missed. The fix is a **pinned list**: an Overture id and the tag it should have.
Each needs a check that it's open and correctly placed.

**Not `historic` (15):** Park Avenue Armory, 54 Below, Riverbank State Park, Joyce Kilmer Park, Louise Nevelson
Plaza, Performance Space New York, Ars Nova, The Kitchen, Knockdown Center, Raffetto's, Pageant Print Shop,
Wing On Wo & Co, Creel and Gow, Sahadi's, Dieu Donné.

**From the 4,816 `historic` ones.** 417 match a Wikidata entry, but most are office and apartment towers. Being
famous doesn't block a place; these have nothing to do there. The ones worth pinning have something to see from
the street:

- **Downtown and nearby:** Life Underground (the bronze figures in the 14th Street station), Bust of Sylvette,
  Gay Street, Hotel Albert Plaque, Hare Krishna Tree, C-Squat, Edward Hopper Studio, Beastie Boys Square, Keith
  Haring Sculpture, Basquiat plaque, Colonnade Row Plaque, Hess Triangle, Yiddish Walk of Fame, the Freewheelin'
  Bob Dylan street.
- **Elsewhere:** Pepsi-Cola Sign, Staple Street Skybridge, Cortlandt Alley, Group of Four Trees, Library Walk,
  Marilyn Monroe's Subway Grate, Ghostbusters firehouse, Jane's Carousel, the Archway under the Manhattan Bridge,
  Shorakkopoch Rock, the Lovelace Tavern remains, the Big C Rock, the Brill, Chanin and Helmsley buildings, and four
  Central Park arches (Inscope, Glen Span, Greywacke, Ramble).

Hess Triangle, the Yiddish Walk of Fame and the Bob Dylan street carry Overture's default score, so they also need
a line in the API's checked-open list.

**Left out on purpose:** Gramercy Park (needs a key), Patchin Place (private), Freedom Tunnel and the Staten Island
Farm Colony (unsafe or off limits), Central Park Carousel and the Survivor Tree (pinned in the wrong place).

## 4. Warn before a reload changes anything

Today `DRY_RUN=1` only prints the Job. The hidden count appears after the change is made.

The dry run would run the real comparison on the PC, against a read-only copy of the place list from production:

1. It checks that the deployed ingest image and the local checkout are the same commit.
2. It downloads the same Overture extract and tags it with the same code. No Job, and nothing written in production.
3. It prints:
   - how many places would be updated, hidden, brought back or retagged, citywide and downtown, next to the current totals;
   - hidden places by reason: closed, gone, or no tag, with the 15 most common category moves and 10 random names each;
   - any place on a **watch list** that would be hidden, first and by name. The list starts with the pinned
     places and about 40 well-known ones such as the High Line. The owner's CSVs can be added locally and stay out of the repo.
4. It ends with **STOP** if a watch-list place would be hidden, or if more than 2% of visible places would be.
   On 2026-12-24 that was 8.6%, with the High Line among them.

The real reload would take the reviewed number (`MAX_HIDDEN=<n>`) and refuse to commit if it would hide more.
The load is already one transaction, so refusing changes nothing.

## Order

| # | PR | Size |
|---|---|---|
| 1 | The dry-run report, watch list and `MAX_HIDDEN` | M |
| 2 | The rule, with tests from the tables above | M |
| 3 | The pinned list, after each place is checked | S |
| – | Plant shops, already queued | S |

The report goes first so it can show what 2 and 3 do. Then one deploy and one reload, each with its own approval.
Before that, the 180 test quests are rerun to show what changes.

The rule also returns 15 offerable places tagged `plants`, mostly florists. The plant shops PR decides those.

## Questions

1. Table B: is any line too loose? Music venue to bar is the riskiest.
2. The pinned list: anything to add or drop?
3. Is 2% the right point for the dry run to say STOP?
