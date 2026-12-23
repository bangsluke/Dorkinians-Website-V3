# Improvement plan, December 2026

Covers `V3-Dorkinians-Website` and `database-dorkinians`. Written 23 December 2026 against app version 3.7.0. The table shows what has been built since.

## Status, 23 December 2026

Built locally, not committed or deployed.

| Item | Status |
| --- | --- |
| F1, F2, F3 | Done. F2 needs `SEED_CRON_SECRET` set before deploying (see `docs/MONITORING.md`) |
| Phase 1 | Done, except `.env.example`, the skip limit and WebKit |
| Phase 2 | Done, except saving stats on the device, updating the page after a background refresh, lazy charts on Team, Club and Comparison, and a size limit in CI |
| Phase 3 | Server cache on the stats routes and one team-comparison request are done. Netlify CDN caching and purging after a seed are not: first check on a deployed develop site that the cache keeps players apart |
| Phase 4 | Priority 1 tests started in `__tests__/e2e/11-reliability`. The mocked suite is not built |
| Phase 5 | Four share cards built behind the 3.7.1 feature gate. Not yet tried on real phones |
| Phases 6 to 8 | Not started. See `CHATBOT_CLAUDE_PLAN.md` |

Sizes: **S** is one small PR, **M** is one larger PR, **L** is several PRs.

## Fix first

These came up during the review. They matter more than any of the seven topics.

### F1. Local tests write to the production cache (S)

`jest.setup.js` loads the real `.env`, which holds the production Upstash credentials. `__tests__/unit/api/player-stats-bootstrap.test.ts` calls a route that saves its result to Redis, using a real player's name. Every local run therefore puts mock data (`appearances: 5`, `"1st XI"`) on the live site for that player. This happened during this review.

The Redis entry lasts 5 minutes, but server memory and the CDN can each add about 5 more. A browser that loads the player in that window can keep the bad copy in `localStorage` until the date changes.

- Blank `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in `jest.setup.js`.
- Make `getRedisClient()` return `null` when `NODE_ENV === "test"`, unless a test opts in.
- Add a unit test that fails if a Redis client can be created under Jest.
- Add an environment prefix to cache keys, so local and develop never share keys with production.

Until this is done, don't run the unit tests locally with the current `.env`.

### F2. Admin endpoints without a login check (S)

Found by reading the code. I did not call these endpoints.

| Endpoint | Problem |
| --- | --- |
| `GET` and `DELETE /api/admin/unanswered-questions` | No session check. Anyone could read or clear the log |
| `netlify/functions/trigger-seed.js` | Accepts any POST, then adds the secret seed key itself. Anyone could start a full rebuild and choose the notification email address |
| `/admin` page | `proxy.ts` checks that a session cookie exists, not that it is valid |

- Use the existing `lib/auth/session.ts` helper on both admin actions.
- Require a shared secret header for the cron call to `trigger-seed`. Update the cron job at the same time, or scheduled seeding stops.
- Remove the hard-coded email address from both trigger-seed files and read it from the environment.

### F3. The database driver is sent to browsers (S)

`ClubStats.tsx` imports a small sort function from `lib/stats/clubTopPartnerships.ts`. That file imports from `app/api/player-data/route.ts`, which imports `lib/neo4j.ts` and `neo4j-driver`. The driver ends up in a 142KB (gzipped) chunk that loads with the Stats page.

- Move `sortClubPartnershipPairs` and its type to `lib/stats/partnershipSort.ts`.
- Move `buildFilterConditions` out of the route file into `lib/`.
- Add `import "server-only"` to `lib/neo4j.ts`, so a repeat fails the build. Check first that Jest and the scripts still load it.

I found no credentials in this path: the connection details are read from server-only environment variables.

---

## 1. Five best speed improvements

**Measured starting point.** October baseline, mobile: 1.2s from tapping Stats to useful content, with 13 API calls; 2.0s for TOTW. From one request each today, after a quiet period: home page 4.6s, `filter-bootstrap` 6.0s, `totw/current-week` 7.3s. The same two endpoints took about 0.5s once cached.

| # | Change | Why it wins | Size |
| --- | --- | --- | --- |
| 1 | Keep caches warm between visits | Removes the 4-7s first visit | M |
| 2 | Make the Stats download smaller | 350KB gzipped now | M |
| 3 | Cache the stats POST routes and combine calls | They hit the database on every view | L |
| 4 | Fix the browser-side cache | Duplicate requests, nothing kept after a reload | M |
| 5 | Remove the wasted preload | About 25 requests whose results are never read | S |

### 1.1 Keep caches warm

`filter-bootstrap` asks for `stale-while-revalidate`, but production returned only `public,max-age=300`, and the stale copy was not served while refreshing.

1. Send `Netlify-CDN-Cache-Control` with `durable` and a long `stale-while-revalidate` on read-mostly GET routes. Check the syntax in Netlify's docs, then confirm it with `curl` on develop.
2. Tag responses and purge them when a seed finishes, so long caching can't show old results.
3. After each seed, request the main endpoints once: filters, players, TOTW, league results, records.
4. Add `Cache-Control` to the GET routes that have none, including club records, milestones, awards, badges and league fixtures.

`TOTW` deliberately has a 60-second cache so it updates after a seed. Only lengthen it once step 2 works.

### 1.2 Make the Stats download smaller

1. Fix F3.
2. Load Player, Team, Club and Comparison separately. `StatsContainer.tsx` currently imports all four.
3. Load Recharts only when a chart scrolls into view on Team, Club and Comparison, as Player Stats already does with `LazyWhenVisible`.
4. Fail CI if the Stats chunk group goes over an agreed size. Suggested first limit: 200KB gzipped.

### 1.3 Cache stats POST routes and combine calls

1. Add `apiCache` to monthly, form, streaks, fantasy, game details, team-data-filtered, top players and club routes.
2. Put a seed version in every key, taken from `lastCutoverAt` on `DorkiniansSeedingMeta`. A new seed then makes old entries unreachable.
3. Sort filter values before building keys, so the same filters always match.
4. Replace the 8 team-comparison calls on Club Stats with one request. They also use 8 of the 60 calls a minute each visitor is allowed.
5. Add a second player bootstrap for the below-the-fold sections.

### 1.4 Fix `cachedFetch`

In `lib/utils/pageCache.ts`:

- Share one request between identical callers that are waiting at the same time.
- Tell the component when a background refresh arrives. Today it keeps showing the old copy.
- Keep results in IndexedDB, keyed by seed version, so a returning visitor sees stats immediately.
- Limit the number of entries, and delete the unused `useCachedFetch` hook.

### 1.5 Remove the wasted preload

`preloadStatsData` in `lib/stores/navigation.ts` (about 740 lines) runs when the stats menu opens. It writes to `preloadedStatsData`, which no component reads, and it repeats several requests. Delete it and replace it with section 4.

**Success targets:** first visit after a quiet period under 1.5s for cached endpoints; Stats tap to useful content under 700ms; no more than 6 API calls on opening Stats.

---

## 2. Chatbot

### Why adding a question is slow today

- About 1,190 lines contain hard-coded phrase checks (`includes("...")`), spread across the analyser, the service and the handlers.
- Order matters, so a new phrase can break an old one.
- `chatbotService.ts` is 9,954 lines and mixes understanding, queries and wording.
- Per-question state sits on one shared object, so two simultaneous questions could mix.

### Target design

```
question -> router -> { tool, parameters } -> validate -> run tool -> answer template
```

Each ability becomes one file in a registry:

```ts
{
  id: "best_partner",
  description: "Who a player wins most with",
  params: z.object({ player: PlayerName, minGames: z.number().optional() }),
  examples: ["Who is my best partner?", "Who do I win most with?"],
  run: (params) => getPartnerships(params),   // same code the Stats page uses
  answer: (data) => ({ text, visualization }),
}
```

Adding an ability then means adding one file. The example questions become its tests, and the numbers always match the Stats pages because both use the same function.

### Choosing the tool

| Option | Good | Bad |
| --- | --- | --- |
| A. Match against the example questions, no AI service | Free, private, predictable | Weak on unusual wording |
| **B. A first, then a Claude model when A is unsure (recommended)** | Handles free phrasing; numbers still come only from your code | Small running cost, one outside service |
| C. Let a model write database queries | Most flexible | Wrong or slow queries, and security risk. Not recommended |

With option B the model only picks a tool and fills in its parameters. It never writes the answer or any number. If it fails or times out, the current chatbot answers.

**Estimated cost of option B**, assuming 4,000 input and 500 output tokens per question with no prompt caching:

| Model | Price per million tokens (in / out) | Per 1,000 routed questions |
| --- | --- | --- |
| Claude Opus 5.6 | $4 / $20 | about $26 |
| Claude Haiku 5.5 | $0.10 / $0.50 | about $0.65 |

Anthropic describes Haiku 5.5 as built for classification and routing. Run both against the test set in step 1 before choosing. Questions can include player names, so the privacy text would need a line about it. Opus 5.6 also needs 30-day data retention.

### Steps

1. **Test set (S).** Collect questions from the unanswered-questions log, the existing chatbot tests and the example questions, each with the expected tool. Score the current chatbot first.
2. **Registry (M).** Build it with three new abilities: partnerships, impact and badges. This also completes TODO Wave 3. Run it before the old code, with the old code as fallback.
3. **Request state (S).** Pass per-question state as an argument instead of storing it on the shared object.
4. **Router (M).** Add option A, then option B behind a setting, with a daily spending limit and cached results.
5. **Move old abilities (L).** One question type per PR, deleting the phrase checks each one replaces. This achieves the planned `chatbotService` split.
6. **New abilities:** head-to-head comparison, "since when" questions, next milestone, opposition records, season summary.
7. **Better misses (S).** When unsure, offer the three closest questions instead of an apology.

---

## 3. TODO.md

**Ticked, with evidence beside each item:** production `ALLOWED_ORIGIN`, type-check, both implicit-`any` items, caching, compression, and "Deploy main". Eight partly finished items stay open with a note on what is left.

| Outstanding | Can I do it? | Notes |
| --- | --- | --- |
| Wave 2: 16 badges | 3 chosen and built, then you re-seed | Bench Utility, Points Engine and Team Loyalist are in; the other 13 were not chosen |
| Wave 3: chatbot partnerships, impact, badges | Yes | Section 2, step 2 |
| 0E: stronger TOTW test | Yes | Section 6 |
| 0F: streak checks | Partly | I can automate "Stats equals chatbot equals rankings". Changing seed data needs you |
| 5B: production smoke test | Partly | Can be automated. Real phone layout needs you |
| Wave 4: engineering | Yes | Sections 1, 2 and 7 |
| Chatbot CORS check in a real browser | Partly | The preflight passes; the POST itself is untested |
| 5C: delete feature flags | Deferred by you | No action |

### Badge notes

- The evaluator only supports "higher is better", so **Minutes-per-Goal Master** and **Card-Free Career** need a converted score or a new "lower is better" option.
- **Dual Threat**, **Big Match Winner** and **Road Warrior** need two conditions. Return the lower of the two tiers.
- Four inputs don't appear in the seeder's services or schema: goal involvements per app, assists per app, win rate when starting, and appearances for most-played team. Calculate them during seeding.
- Set tiers from the real spread of player values, so diamond stays rare.
- Do all 16 together, so only one full re-seed is needed.

---

## 4. Prefetching

Fetch what someone is about to open, using the **same cache key** the page uses, so the tap finds the data ready. The current preload fails because it uses a different store.

| Signal | Prefetch |
| --- | --- |
| Player selected on Home | Already loads player stats. Add form and streaks |
| Finger down or hover on a footer or sidebar item | That page's code and its first request |
| Stats page idle for 2 seconds | First request for the next sub-page in swipe order |
| Stats menu opened | Code for the four sub-pages, no data |
| TOTW week shown | The previous week |
| Player row visible or hovered in a list | Profile route |
| Filter panel opened | Filter options only, never filtered results |

**Rules**

- One helper, `prefetchPage(page, context)`, that calls `cachedFetch`. It depends on 1.4 so a tap during a prefetch joins the same request.
- At most 2 at a time and 6 per page view.
- Skip on data saver, 2G and 3G, or when the tab is hidden. `DynamicChunksPrefetch` currently allows 3G.
- Never prefetch a rate-limited route until 1.3 is done.
- Record how many prefetches get used. Remove any signal under about 30%.

---

## 5. Shareable stats graphic

### Why it looked wrong

These come from reading the code. I have not rendered it.

| Problem | Effect |
| --- | --- |
| `html2canvas` has limited CSS support, and the card relies on CSS filters to turn black icons white | Icons likely invisible on the dark card |
| Capture waits a fixed 500ms while charts animate | Half-drawn charts |
| Awards option is called `awards-and-achievements` in one place and `captaincies-awards-and-achievements` in another | Blank awards card |
| "GK Clean Sheets" shows total clean sheets | **Wrong number** |
| Some titles are missing, and the option list goes stale | "Visualization" as a heading, missing choices |
| 10-14px text on a 1080px image | Unreadable on a phone |
| Long lists and filter summaries have no limit | Content cut off |
| Cancelling the share sheet counts as an error | Needless alert |

### Recommendation: draw it on the server

Use `ImageResponse` from `next/og`, which already draws the Season Wrapped preview images. Every device then receives the same picture, so there is one result to check instead of one per browser.

1. **Card registry.** Each card has an id, title, data function, "has enough data" rule and layout. Options, titles and data come from the same entry, which removes the mismatched-name bugs.
2. **One route:** `/api/share/[card]`, with size and filters as parameters. It takes a player and filters and looks up the numbers itself, so nobody can forge a card.
3. **Sizes:** 1080x1350 (default), 1080x1920 for stories, 1200x630 for link previews.
4. **Layout rules:** 28px minimum text, white icon files, at most 6 list rows then "+N more", short filter summary, simple SVG charts without animation.
5. **Share flow:** preview, then the share sheet, otherwise download. Prepare the image before the tap, because iPhones can block sharing after a long wait. Ignore cancellations.
6. Delete `html2canvas` and the old 1,429-line card.

Start with four cards: key performance, seasonal chart, form, and awards. Then add the rest. Release it as a gated feature with a version bump and release notes, following `AGENTS.md`.

### How to prove it is right

| Check | Method |
| --- | --- |
| Right numbers | For each card, compare its data with the Stats page for the same player and filters |
| Looks right | Saved reference images for every card and size, compared in CI |
| Awkward cases | Fixture players: new player with zeros, goalkeeper, very long name, 300+ appearances, one season, all filters on |
| Nothing cut off | Longest-value fixtures reviewed on a contact sheet |
| Sharing works | Playwright with a fake share sheet: share, cancel, unsupported, slow network |
| Your approval | One contact sheet page with every card, size and fixture |
| Real devices | You share once to WhatsApp and Instagram from an iPhone and an Android phone |

### Other pages

In order of value: Players of the Month, badge unlocked, player comparison, team season summary, club records, league table, chatbot answers. TOTW and Wrapped already share, using `html-to-image`. Move them over only if they cause problems.

---

## 6. End-to-end tests

### Main finding: tests skip instead of failing

There are 140 tests and about 179 `test.skip` calls, mostly "if it isn't visible, skip". If Club Stats stopped rendering, those tests would skip and the 90% gate would still pass, because it counts only passes and failures. The last full run recorded in the repo (July) had 158 passed, 2 failed and 80 skipped.

Three tests check almost nothing:

- **8.1** accepts any status below 600, so a chatbot error passes.
- **9.2** does nothing when there is no share button.
- **7.1** accepts any URL containing "admin".

CI also tests the **deployed site**, not the code in the pull request.

### Fix the foundation

1. **Fixed data (L).** Run a mocked suite against a build of the PR, using saved API responses. No skips allowed. Keep a small live suite for the deployed site.
2. **Skip limit (S).** Fail the gate if skips go above an agreed number, and lower it over time.
3. **Tighten 7.1, 8.1 and 9.2 (S).**
4. **Add WebKit (S).** Nothing covers iPhone Safari today.

### New tests

| Priority | Area | Tests |
| --- | --- | --- |
| 1 | Filters | Season, team and location change the numbers; reset restores them; filters survive a page change |
| 1 | Consistency | Goals, appearances and streaks match across Stats, profile and chatbot |
| 1 | Admin security | Signed-out calls to admin APIs and seed trigger are refused |
| 1 | Failures | API 500, 429, timeout and offline each show a message and a working retry |
| 1 | Chatbot | Follow-up question, unknown player, unanswerable question, over-long input, table and chart answers |
| 2 | Profile | No spec exists: headline stats, badges, tooltip or modal, invalid name, direct link |
| 2 | Mobile TOTW | Remove the blanket mobile skip and use fixed data |
| 2 | TOTW 4.14 | Week content changes to the expected players, not only the week label |
| 2 | Comparison | Two players, swap, same player twice |
| 2 | App updates | Update prompt appears, gated feature stays hidden until accepted |
| 2 | Accessibility | Automated scan on each page, keyboard use of menus and modals |
| 3 | Wrapped | Friendlies switch, autoplay, slide image |
| 3 | Data removal and feedback | Form validation, success and failure |
| 3 | Browser history | Back, forward and refresh on each page |
| 3 | Speed | Request count and chunk size limits |

Housekeeping: `10-performance` and `10-wrapped` share a number, and there is no `test:e2e:wrapped` script.

---

## 7. Architecture action plan

The document was well out of date. It now opens with a "Status check: 23 December 2026" table, and the finished items are ticked. The largest corrections: type errors are at 0, not 325+; Playwright and distributed caching exist; image optimisation is **off** on Netlify although it was marked complete.

| Outstanding | Recommendation | Size |
| --- | --- | --- |
| Type-check not enforced | Do now: add to CI and remove `ignoreBuildErrors`. It already passes | S |
| Chatbot validation | Do now: Zod schema, 500-character limit | S |
| `.env.example` and rate-limit note | Do now | S |
| Error tracking | Do soon. There is none, so production failures go unseen. Needs an account from you | S |
| Web Vitals | Do soon. `WebVitals.tsx` is an empty stub | S |
| Image optimisation | Test Netlify's image service on develop, then decide | S |
| Request dedupe, prefetch, bundle | Sections 1 and 4 | - |
| Split `chatbotService` | Through the registry in section 2, not as a separate rewrite | L |
| Split navigation store | Removing the preload cuts about 740 of 2,541 lines. Then split out filters and cache | M |
| `trigger-seed` exists twice | Keep one, with F2 | S |
| Offline use | Raise the 16-entry limit and test it, after 1.4 | S |
| 80% coverage target | Prefer the consistency tests in section 6 | - |
| Load testing | Skip unless traffic grows | - |

---

## Order of work

| Phase | Contents | Needs from you |
| --- | --- | --- |
| 0 | F1, F2, F3 | Update the cron job's secret |
| 1 | Type-check in CI, Zod, `.env.example`, tighten weak tests, skip limit | - |
| 2 | Speed 1.5, 1.4, 1.2, then prefetching | - |
| 3 | Speed 1.1 and 1.3, with purge after seeding | Deploy both repos |
| 4 | Mocked e2e suite, priority 1 tests | - |
| 5 | Share graphic: four cards, contact sheet, then the rest | Approve the designs, test on two phones |
| 6 | Chatbot test set, registry, partnerships, impact, badges | Choose the router |
| 7 | 3 badges (built): Bench Utility, Points Engine, Team Loyalist | One full re-seed |
| 8 | Move old chatbot questions, split the store | - |

Phases 5, 6 and 7 are independent and can be reordered.

## Decisions for you

1. **Chatbot router:** free matching only, or add a Claude model for unclear questions? I recommend adding it, once the test set shows the gain.
2. **Share graphic:** are you happy with server-drawn cards in a simplified style, rather than exact copies of the on-page charts?
3. **Error tracking:** decided. Leave Sentry out for now and consider it later.
4. **Badges:** all 16 in one release, or start with the three TODO.md suggests (Ever Ready, Bench Utility, Form Floor)?

## What was and wasn't checked

- **Run:** type-check (0 errors), 335 unit tests (all pass), chunk sizes from the 21 December build, single timing requests to production.
- **Not run:** Playwright, a fresh build, lint, integration tests, database queries, anything on a real phone.
- **Local copy:** `develop` is 2 commits behind `origin/develop`. Pull before starting.
