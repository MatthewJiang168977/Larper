# End-to-end tests

`pnpm test:e2e` runs them on a production build at 390 and 1280px, in Chromium. Larper's API,
Clerk and the map tiles are mocked (`mocks/`), so it needs no key, account or network. The
build is in `restricted` sign-up mode, as production is.

Tests find things by role and accessible name (`screens.ts`), so a new look runs the same tests.
A name changes there only when the product's wording changes.

`NEXT_PUBLIC_LOOK=scrapbook pnpm test:e2e` runs them on the scrapbook look. CI runs both.

## CORS

The web app calls the API from another origin, so a browser asks permission first (a
preflight). **With `route` interception on, Playwright answers preflights itself and approves
any method**, so most tests here can't catch a method the API doesn't allow.
`delete-data.spec.ts` can: it uses no `route`, and serves the API mock on a real port
(`api-server.ts`). A test of a new `PUT` or `DELETE` call belongs on that server too. The
mock's CORS headers come from the API's own settings (`apps/api/src/cors.ts`).

## The quest screen's speed

`pnpm exec playwright test -c playwright.perf.config.ts` measures how long the quest card takes to
show and to answer a tap, on the same build and mocks. It isn't part of `pnpm test:e2e` or CI: run
it on a quiet machine. `perf/quest.perf.ts` says what each number means.

- `RUNS=1` is a quick check that it works. The default is 9 runs per case.
- `BUDGET_MIN=30` stops sampling after 30 minutes and reports what it has.
- `ORIGINS="before=http://localhost:3101,after=http://localhost:3111"` compares builds that are
  already running, taking turns.
- `STEPS=1` prints each step, to see where a stuck run is.

Each run is added to `test-results/quest-perf.jsonl` as it happens.

## What mocked auth can't prove

The stand-in Clerk (`mocks/clerk-browser.js`) **draws no form**. `/sign-in` and `/sign-up` are
tested with an empty space where Clerk's form goes. A green run says nothing about these. Check
them on a Vercel preview with a real Clerk instance:
Scrapbook's are at `/design-lab/auth?look=scrapbook` and `/design-lab/auth/sign-up?look=scrapbook`,
with the flag off too. Those are Clerk's own forms, not a drawing of them.

**Clerk's forms as drawn**
- Fields, labels, "continue", "continue with Google" and the "or" divider exist and are named.
- Larper's theme and wording apply to them (`clerk-appearance.ts`, `clerk-localization.ts`).
- They fit at 390 and 1280px, with 44px targets and no sideways scroll.
- Keyboard order runs through the form and on to the demo button, with visible focus.
- Contrast and axe, including error and disabled states.
- Reduced motion switches off Clerk's animations.

**Flows**
- Email and password, a wrong password, an unknown email, the emailed code, a forgotten
  password, and the new-device check.
- Google: going there, coming back, and cancelling.
- Errors appear in Larper's words.
- Sign-up as production has it: "invite only, for now.", its "sign in" link, and an invitation
  email's link through to a new account.
- Clerk's bot check on sign-up.
- Sign-in's own "Sign up" footer is hidden.

**What happens around them**
- "sign in" on the landing page: the test shows the button asks Clerk to redirect. Where real
  Clerk sends the visitor, and back to afterwards, is Clerk's.
- The demo: the test shows the app asks for a ticket, hands it to Clerk and goes home. Real
  redemption, one-time use, the session cookie and its refresh, and the API's rate limit aren't
  exercised.
- A signed-in visitor opening `/sign-in` or `/sign-up`.
- The account window: only Larper's own pages inside it are drawn. After deleting an account,
  real sign-out and Clerk's removal of the user.
- Clerk's script failing to load.

## Also not covered

- axe doesn't judge contrast for text over a picture. `expectContrast` does, on the pages that call it.
- Safari and Firefox.
