# Give each Larper quest a keepsake

**Give each daily quest one small illustrated object that changes when you visit.** A soft serve cone sits beside the clue, earns a date stamp at check-in, then marks the journal entry where you wrote “get the swirl. the line moves fast.” The little cone makes the place recognizable even without a photo. The stamp tells you what happened. Your note gives you a reason to come back. Build that whole journey first, with a useful offer that works while the map loads.

## One detail carries the personality

The pink desktop is [Larper’s current design](../../../../DESIGN.md). The softer [A1 pocket desktop](../../../../docs/plans/design-directions-2026-12.md) is a prototype. I used its screens to infer the feature scope and would keep its quiet windows, peach action and expressive blob. Give the blob a job at moments of uncertainty, like explaining why a check-in failed. The place gets the best line on the screen.

Two Pinterest boards suggest how to separate information from personality. The travel collage pairs print and a circular seal with a photograph. *Hard Copy* puts a personal dedication beside a cassette’s factory specifications ([Pinterest Predicts, travel board on page 16](https://business.pinterest.com/it/pdf/pinterest-predicts/2027-trend-report/?change_language=true#page=16)). In Larper, set the facts in compact, regular type and give the visitor’s words more space. Pinterest’s published board descriptions were accessible. Individual pins were inaccessible.

Foreign Policy used physical stamps to record guest activities in a hotel itinerary ([Wanderlust on Behance](https://www.behance.net/gallery/1031959/Wanderlust)). Iago Schmidt’s illustrated scenes share a distinctive printed edge ([Nippon Stamps on Dribbble](https://dribbble.com/shots/27987032-Nippon-Stamps-Japanese-Travel-Stamp-Collection)). Borrow the consistent impression of ink. Use one original stamp shape, with a readable date and **“visited”** in text. Save the gloss of [Sam Smith’s Aqua study](https://dribbble.com/shots/7563267-Mac-OS-X-Aqua-Button) for the primary action. Keep the paper matte so a stamped visit never looks tappable.

## The offer should make sense without the map

Lead with “find the counter under the escalator” when the clue is verified. Follow with the venue, neighborhood, distance and one honest reason. “you saved two tea spots this month” works only with that history. Otherwise use a known specialty or omit the line. Keep both decisions visible at phone width. Reserve the icon’s space so its arrival never moves a button.

Fix the [A1 map fixture](../../../../docs/screenshots/a1-2026-12/map-day.png) before testing. It places a Flushing offer beside Washington Square. That mismatch could make a good layout look untrustworthy. The [deck](../../../../docs/screenshots/a1-2026-12/deck-row-open.png) also names future places, which implies a commitment. [Playdate’s weekly delivery schedule](https://play.date/games/seasons/one/) gives people something to anticipate. Try a single hint for tomorrow and reveal the venue after checking availability. Compare it against showing today alone.

## A visit is complete before anyone writes

Show the stamp only after the server confirms arrival. If the person is too far away, explain the distance and offer a retry. After success, let them leave immediately. Replace the competing draft message and raw reaction code in the [check-in study](../../../../docs/screenshots/a1-2026-12/checkin-note-draft.png) with one optional private field. Keep reactions separate. If saving fails, preserve the draft and make clear the visit already counted.

[Apple Journal’s two outings](https://www.apple.com/newsroom/images/2023/12/apple-launches-journal-app-for-reflecting-on-everyday-moments/article/Apple-Journal-app-2-up_big.jpg.large.jpg) use different amounts of media around a consistent visual anchor. Give Larper entries the same flexibility. Collapse an empty note completely. Keep skipped offers findable as quiet dated lines. A photobooth can have an original strip of blank frames without implying anyone took a photo.

## Sharing should fit an existing conversation

[Mapstr’s drawer](https://cdn.prod.website-files.com/6488354fa807724b80ed3378/64bfc2672cc46c71a5cf86bf_MG_B2C_TagFriend.webp) keeps the curator visible while browsing. [Google Maps and The Marías](https://blog.google/products-and-platforms/products/maps/the-marias-share-their-favorite-spots-on-google-maps/) give a collection a specific creative reason to exist. Test one attributed guest pick, such as “places to draw while it rains,” before building profiles or a feed.

Start with **“share place”** and a preview containing only the public venue name and address. Build the payload from those two fields. Verify the actual outgoing text excludes the note, visit status, date, route and personal identifiers. Later, test an on-demand illustrated keepsake inspired by [Strava’s transparent stickers](https://support.strava.com/en-us/articles/17718841-how-do-i-share-my-strava-activity-to-instagram-stories-as-a-transparent-sticker). Check file sharing on both mobile platforms before promising a Stories workflow.

## Measure the first useful decision before adding polish

The [historical quest benchmark](../../../../docs/perf/first-quest-card.md) reports **3.44 seconds versus 3.33 seconds** across paired seven-run medians. The candidate reached 4.84 seconds in its slowest run. This is historical lab evidence with mocked authentication. No fresh timings were collected. [QuestHome](../../../../apps/web/components/quest/quest-home.tsx) already joins account and quest results and delays map startup until the sheet paints or three seconds elapse.

The script looks for the literal text “The Basement Record Shop”, so a different fixture could go undetected. First, verify the [existing harness](../../../../docs/perf/first-quest-card.mjs) detects A1. Record card paint, enabled decisions and usable map separately. Repeat seven cold runs per build at 390 × 844, 4× CPU slowdown, 1.6 Mbps and 150 ms latency with local fixtures. Add warm visits, delayed or denied location and retry. Trace which response finishes last and whether the map competes with a late offer. If rendering dominates, test fewer decorative layers ([MapLibre guidance](https://maplibre.org/maplibre-gl-js/docs/guides/large-data/)).

Then ship the offer through private journal as one testable flow. Aim for **20% faster median time to an enabled decision** against a fresh baseline while preserving map readiness and acceptance success. Separately track the 75th-percentile [Web Vitals](https://web.dev/articles/defining-core-web-vitals-thresholds) targets of 2.5 seconds for LCP, 200 ms for INP and 0.1 for CLS. Keep sharing and deck experiments independently reversible.

## Conclusion

The decisive test comes a day later. Show people otherwise identical journals with and without the illustration. Ask them to find the photobooth, identify which places they visited and explain what a friend would receive. If the object helps recognition but the stamp confuses visit status, keep the drawing and simplify the mark. That result would tell Larper where to invest its next hour of illustration work.

