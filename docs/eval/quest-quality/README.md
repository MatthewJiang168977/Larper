# Quest quality measurements

The numbers behind [the pilot quest-quality plan](../../plans/quest-quality-pilot.md). Nothing here
runs in the product. `fixes.cjs` and `kinds.cjs` are drafts, for measuring only.

| File | What it answers |
|---|---|
| `picks.md` | the quest and top 3 leads at 30 spots for 6 tastes, before and after |
| `measure.cjs` | writes `picks.md` |
| `overlap.cjs` | which tags fire together |
| `week.cjs` | how often a kind repeats over 7 days |
| `verified.cjs` | how many hand-checked places an area needs |
| `closed.py` | how well each closed-place signal matches city inspections |
| `rescue.cjs` | placeholder listings to look at before they are dropped |

To run them, load an extract into a **local** database (as the CI database job sets one up), build
`apps/api`, then:

```bash
DATABASE_URL=... node docs/eval/quest-quality/snapshot.cjs pilot/places.json
node docs/eval/quest-quality/measure.cjs pilot/before.json pilot/places.json docs/eval/quest-quality/picks.md
```

"Before" was rebuilt locally as production got there: Overture 2026-09-23.1, then 2026-12-16.0, both
with the loader production runs (`8935371`). "After" is 2026-12-16.0 with `main`'s loader (`9da0c54`).
The snapshots are Overture data and stay in the gitignored `pilot/`.
