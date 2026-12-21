# Larper motion design plan

> **Status: parked until after the week-4 pilot.** Nothing here is scheduled. It records the
> direction so it can be picked up later.
>
> **Sources.** The notes that mention a video workflow (collect references, storyboard, rough
> pass, inspect, polish) come from the YouTube storyboard frames and chapter descriptions of that
> video. There was no transcript, so treat that part as a summary of its structure, not of what
> was said.

## Already shipped

The motion that exists today. New work should extend these, not replace them (see the Motion
section of [DESIGN.md](../../DESIGN.md)).

| Motion | What it does | Where |
|---|---|---|
| Map camera move | The reveal's camera move is 1.6 s (`duration: 1600`), with `essential: false` so reduced motion skips it. Shorter moves elsewhere: 450 ms to a pin, 500 ms reset, 700 ms view change. | `apps/web/components/map/maplibre-quest-map.tsx` (1.6 s at line 447) |
| Quest sheet spring | `{ stiffness: 420, damping: 40 }` on release of a drag, via `motion/react`. | `apps/web/components/quest/quest-sheet.tsx` (`SPRING`, line 78) |
| Done stamp | 300 ms slam (`SLAM_S = 0.3`) after a confirmed check-in, plus a 100 ms side-to-side shake as the impact and for a refused check-in. Static under reduced motion. | `apps/web/components/quest/quest-sheet.tsx` (`DoneStamp`) |
| Page transitions | React `<ViewTransition>` between pages (90 ms out, 140 ms in) and a 180 ms window open on the landing and journal windows. Added in #141. | `apps/web/app/template.tsx`, `apps/web/app/larper-transitions.css` |
| Sign-in wallpaper drift | A 90 s slow pan over the city wallpaper, by transform alone. **Not on `main` yet:** it is in open PR #156 (`design/auth-account-polish`). | `apps/web/components/auth/larper-os-auth.css` (`larper-auth-drift`), on that branch |

## Make the daily quest reveal Larper's signature move

The map shows where you're going, the quest sheet explains why it's worth the walk, and the Done
stamp marks that you actually went. Those three moments give Larper a motion style that grows
out of the product itself.

### 1. Start with the daily quest reveal

Storyboard four frames using a real quest and a phone viewport:

1. **Orient.** Show the user's location and a readable quest sheet with the place name,
   distance, and next action.
2. **Identify.** Emphasize the destination pin. Hold the camera if the relevant points already
   fit. If the sheet covers the pin or the destination is offscreen, test a short 450–650 ms
   reframe.
3. **Connect.** Try a thin, temporary line from the destination pin to the edge of the quest
   sheet. It should read as a link between the place and the card, with a distinct treatment from
   a walking route.
4. **Rest.** Remove the line and leave the selected pin and quest sheet clear. Let the user pan,
   select another lead, or tap the primary action throughout.

Compare the current 1.6-second camera move, the shorter reveal, and a static frame with clear pin
selection. Use the same quest for all three, then repeat with a longer walk. Ask someone
unfamiliar with Larper to point out the destination and tell you what they'd tap next. Keep the
version that gets them there with the least hesitation.

If the line helps, it is a graphic that can be reused at a larger scale in onboarding or a launch
clip. If it feels busy in daily use, it could still work as a one-time introduction to how Larper
works. The question to test is: can I tell which place this card is about faster?

### 2. Give each interaction a clear job

| Moment | Motion direction |
|---|---|
| Explore another lead | Highlight its pin and update the card together. Reframe only when needed (if both places are on screen, the map holds still and the emphasis moves between them; if a lead is offscreen, the camera follows just far enough to find it). Rapid taps should land on the latest selection. |
| Open the quest sheet | Keep the sheet under the finger during a drag and reuse its existing spring on release. Offer the same open and close states through keyboard controls. Keep the map steady when the pin is already visible. |
| Accept a quest | Acknowledge the tap immediately. Update the action area in place when confirmed so the name and distance stay anchored. |
| Check in | Show pending feedback while Larper checks location. Keep the existing 300 ms Done stamp as the payoff for confirmed success. If the user is too far away, keep the sheet steady and put the reason and retry beside the action. |
| Open the journal | Carry the same stamp angle and ink treatment into the entry. The journal should visually connect the record to the check-in. Explore an animated postcard later if sharing becomes a feature (stamp, neighborhood and place name as a short animated card). |
| Finish onboarding | Keep card swipes quick and show the real quest reveal as the ending. That teaches how the pin and quest sheet relate while delivering something the user can act on. |

Use short, local transitions for routine feedback. 80–120 ms is a starting point for press
feedback and 120–180 ms for small state changes. Use a spring when someone physically releases
the sheet. Treat these as prototype timings.

### 3. Develop the more expressive graphics

Once the quest flow feels good, explore two bigger pieces:

- **A city that changes through the day.** Extend Larper's existing time-of-day palette into the
  quest artwork, pin, or map legend, with distinct dawn, daylight and night treatments. A night
  quest could have a small illuminated pin with a clear resting state while the surrounding city
  stays quiet. Test that the treatment still works outdoors and on a small screen.
- **A short Larper launch clip** (also for the landing page). Bring a city block into view, mark
  one doorway, open a quest card, and close on the Done stamp. Start with captures from the real
  app. Reach for custom 3D only if the shot needs a viewpoint or asset the map can't supply. This
  is the place to explore bigger camera moves, layered labels and transitions, at a scale that
  would be distracting in a daily flow.

### 4. How to prototype and review it

Follow the workflow from the video: collect references, storyboard the beats, build a rough pass,
inspect the output, then polish. For each reference, write down the specific thing you want to
learn from it, like how a camera move preserves a landmark or how a stamp settles after impact.

Start in Larper's `/design-lab/quest` fixture. Review both the phone sheet and desktop dock. Watch
the prototype at normal speed, then inspect the start, midpoint, and resting frame. Try dragging
mid-flight, tapping several pins in succession, loading a long place name, and checking in with a
slow response. Under reduced motion, go straight to the useful map frame and retain the selected
pin, readable status, and static Done stamp.

Order of work:

1. Capture today's behavior.
2. Prototype the pin-to-sheet reveal.
3. Refine the stamp-to-journal connection.
4. Reuse the strongest patterns in onboarding.
5. Make the launch clip.

The first milestone is one quest reveal that helps people find the destination and understand
what to do next. Together the first three steps practice three different skills: directing
attention, giving an action a satisfying finish, and telling a story with a camera.
