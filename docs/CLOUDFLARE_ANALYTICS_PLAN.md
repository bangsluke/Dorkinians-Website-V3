# Moving every site from Umami to Cloudflare Web Analytics

Plan version 2, written 2026-12-12. Built so far: section 4.6 (SoL, as `WebsiteViews.gs` logging to the Life Log sheet, 2026-12-13) and step C, the tracking script and provider switch on all four sites (branch `feature/cloudflare-web-analytics` in each repo, 2026-12-13). Step D for V3 and Portfolio (`cloudflare-weekly-report.mjs`, `cloudflare-report.mjs`, the shared `netlify/functions/lib/cloudflareAnalytics.mjs`, and the provider check in both Umami reports), plus the counting fix below, on 2026-12-20 (branch `fix/cloudflare-analytics-counts`). It covers:
- **Dorkinians Website V3** (this repo);
- **Portfolio V2**;
- **bangsluke Documentation**;
- **Bangeroo Music Website**;
- **New Tab V2**, which shows the stats rather than being tracked;
- **SoL**: its daily, weekly, monthly and annual emails get a new Cloudflare analytics section.

## 0. Counting fix (2026-12-20)

The first week of SoL figures was far too high and jumped from day to day. The causes:
- **The V3 E2E suite runs against production.** It ran on every push and dependency merge, and each run loaded the beacon hundreds of times.
- **Deploy previews and branch deploys** sent beacons under the same site tag.
- The SoL fetch **dropped the bot filter silently** if Cloudflare ever rejected it.

What `diagnoseWebsiteViews()` showed for 7 to 20 December:
- **V3:** 3,470 of 3,600 page views were on `dorkinians-website-v3.netlify.app`. They came in bursts on push days (13, 15, 18 and 20 December), almost all from the US and Canada. The browsers were Windows Chrome and Android Chrome, which are Playwright's emulated desktop and mobile devices.
- **Real V3 traffic** is on `dorkiniansfcstats.co.uk`: 70 page views, all from GB.
- **Cloudflare's bot filter** removed almost none of the test traffic.
- **Sampling:** every figure is a multiple of 10 with a sample interval of 10, so small counts are coarse estimates.
- **Production hosts:** V3 is `dorkiniansfcstats.co.uk` and Bangeroo is `bangeroo.net`. Their `netlify.app` addresses aren't counted.

The fixes:
- **Every beacon is added by a small inline loader.** The loader only runs on the production host (`*_CF_PRODUCTION_HOST`) and never when `navigator.webdriver` is set (Playwright, Puppeteer and Lighthouse set it).
- **Every query filters on the production `requestHost` and `bot: 0`:** SoL's `WebsiteViews.gs` and the shared Node helper.
- **SoL now logs visits as well as page views** and shows visits first.
- **`diagnoseWebsiteViews()` in SoL** logs the figures with and without the filters, plus host, browser, OS, country and device breakdowns.

## 1. Decisions

- **Umami stays fully working, behind a switch.** Nothing Umami-related is deleted or commented out. Each project gets one setting, `ANALYTICS_PROVIDER`, which can be `cloudflare`, `umami`, `both` or `none`. To go back to Umami you change that setting and redeploy. The Umami tracking script, the custom events, the Umami reports and SoL's Site Visitors section all come back as they were.
  - The plan's own code is written so it never edits the Umami code paths. It only adds a check in front of them.
- **Each tracked site gets its own Cloudflare report**, next to its Umami report. Each report checks `ANALYTICS_PROVIDER` when it runs and skips itself if its provider is off. Both stay scheduled, so switching needs no code change.
- **Switching back to Umami needs a paid Umami plan for the reports.** The free Hobby plan has 1 website and no API, so the Umami reports, the New Tab trends and SoL's Site Visitors only work again on Pro ($20 a month) or a self-hosted Umami.
  - **Recommendation:** keep the Umami account open on Hobby, so its dashboards and your past data stay available.
- **Sites tracked in Cloudflare:** Dorkinians V3, Portfolio V2, bangsluke Documentation and Bangeroo. That's 4 of the free 10 sites allowed without running through Cloudflare. SoL's emails gain Bangeroo, which its Umami section never had.
- **`both` is for the cut-over only.** On Umami Hobby, `both` works for tracking only (the Umami reports have no API). Use it for a week or two if you want to compare the two dashboards.

## 2. What Cloudflare can and can't measure

| Can measure (free) | Can't measure |
|---|---|
| Pageviews (`count`) and visits (`sum.visits`, the visits that arrived from another site or a direct link) | Custom events and their properties (`umami.track`, `data-umami-event`) |
| Page path, referrer host and path, country, device type, browser, operating system, date | Unique visitors (no cookies are used) |
| Core Web Vitals, in the Cloudflare dashboard | Query strings and UTM tags |
| 6 months of history. After about 7 days the data is cut down to a sample (`sampleInterval`), so older figures are estimates | In-app navigation that doesn't change the URL. Single-page apps that do change the URL are tracked with `spa: true` |

**The API:**
- `POST https://api.cloudflare.com/client/v4/graphql` with `Authorization: Bearer <CF_ANALYTICS_TOKEN>`. The token needs the **Account · Account Analytics · Read** permission.
- The base query:

```graphql
query ($acc: String!, $site: String!, $s: Date!, $e: Date!) {
  viewer { accounts(filter: { accountTag: $acc }) {
    rumPageloadEventsAdaptiveGroups(
      filter: { siteTag: $site, date_geq: $s, date_leq: $e, bot: 0 }
      limit: 1000, orderBy: [date_ASC]
    ) { count sum { visits } avg { sampleInterval } dimensions { date } }
  } }
}
```

- To get a breakdown, swap the `dimensions` field for `requestPath`, `refererHost`, `countryName`, `deviceType` or `userAgentBrowser`, and order by `count_DESC`.
- **Rate limit:** 300 queries every 5 minutes.
- **Errors come back with status 200** and an `errors` array, so the shared helper must check for that array.

**Risks:**
- Cloudflare doesn't document this dataset; these details come from community write-ups. Step B below is a one-off test query before anything is built on it.
- The token is a secret, so it's used only on a server (Netlify functions and Apps Script), never in the browser.

## 3. Shared pieces (written once, copied into each project)

1. **`cloudflareAnalytics` helper**: `cfQuery(query, variables)`.
   - Posts to the GraphQL endpoint, throws when the `errors` array isn't empty, and returns `data.viewer.accounts[0]`.
   - Two versions, which do the same thing: a Node/ESM one for the Netlify functions and an Apps Script one using `UrlFetchApp`.
   - Ready-made calls:
     - `cfTotals(site, from, to)`, which returns `{ pageviews, visits, sampled }`;
     - `cfDaily(site, from, to)`, which returns one row per date;
     - `cfTop(site, from, to, dimension, n)`, which returns the top n values with counts.
2. **Beacon snippet**, the Cloudflare tracking script. Each site loads `https://static.cloudflareinsights.com/beacon.min.js` with `data-cf-beacon='{"token":"<public beacon token>","spa":true}'`, only when `ANALYTICS_PROVIDER` is `cloudflare` or `both`.
3. **Provider check**: `useCloudflare = ["cloudflare","both"].includes(p)` and `useUmami = ["umami","both"].includes(p)`. A missing or unknown value counts as `cloudflare`.
4. **CSP** (each site's security headers):
   - add `https://static.cloudflareinsights.com` to `script-src` (and `script-src-elem`), and `https://cloudflareinsights.com` to `connect-src`;
   - keep the Umami entries, so either provider works without a header change.

---

## 4. The plan for each site

Each site's section has the code changes (mine) and then your steps.

### 4.1 Dorkinians Website V3 (this repo, Next.js on Netlify)

**Today:**
- the Umami script is gated by `featureFlags.umamiAnalytics` (currently `false`);
- about 50 `trackEvent` calls (`lib/analytics/events.ts`);
- `netlify/functions/umami-weekly-report.mjs`, a detailed Friday email built on about 98 Umami API calls;
- an Admin Panel link to the Umami dashboard;
- privacy wording in `DataPrivacyModal.tsx`.

**Code changes:**
1. **`lib/analytics/provider.ts`** reads `NEXT_PUBLIC_ANALYTICS_PROVIDER` and exports `useCloudflare` and `useUmami`. In `config-and-release/config.ts`, `umamiAnalytics` stays, documented as "also needs the provider to include umami"; the presets are unchanged.
2. **`app/layout.tsx`:**
   - the existing Umami `<Script>` and `<UmamiAnalytics />` block runs when `featureFlags.umamiAnalytics || useUmami`;
   - a new beacon `<Script>` with `nonce={nonce}` and `strategy="afterInteractive"` runs when `useCloudflare` and `NEXT_PUBLIC_CF_BEACON_TOKEN` is set.
3. **`trackEvent` calls** are unchanged. They already do nothing when `window.umami` is missing, and work again as soon as Umami is back.
4. **CSP** in `proxy.ts` and `lib/utils/securityHeaders.ts`: add the Cloudflare addresses and keep the Umami ones.
5. **`netlify/functions/cloudflare-weekly-report.mjs`**, scheduled Fridays at `0 0 * * 5`, skips itself unless `useCloudflare`. It reuses the Umami report's styling, its SMTP sending and its Sunday-to-Sunday UTC week windows (`getCompletedUtcWeekWindows`, `buildWeeklyRanges`). The email contains:
   - headline pageviews and visits, with the change on the week before;
   - a day-by-day table;
   - top pages (`requestPath`: `/`, `/settings`, `/profile`, `/wrapped`, `/admin`);
   - top 5 referrers, countries, devices and browsers;
   - a 16-week visits trend, marked approximate;
   - a link to the Cloudflare dashboard.
   - That's about 8 GraphQL calls.
6. **`umami-weekly-report.mjs`:** add one line at the top of the handler, `if (!useUmami) return skipped`. Nothing else changes.
7. **`netlify.toml`:** add `[functions."cloudflare-weekly-report"]` with a 30s timeout, and keep the Umami entry.
8. **Admin Panel:** add a Cloudflare dashboard card, shown when `useCloudflare`. The Umami card shows when `useUmami`.
9. **Privacy modal:** wording for each provider, chosen by the switch (Cloudflare: no cookies, no personal data; Umami: the current text).
10. **Tests:**
    - provider parsing;
    - the layout picks the right script for each value;
    - the Cloudflare report's parsing (an `errors` array, sampling, an empty week);
    - in `loadSpeedAuditHelpers.ts`, add `countCloudflareInsights`;
    - keep the Umami flag tests.
11. **Docs:**
    - add `docs/CLOUDFLARE_ANALYTICS.md`;
    - in `docs/UMAMI_ANALYTICS.md`, add a note on switching back;
    - update `.env.example` (the new variables plus `NEXT_PUBLIC_ANALYTICS_PROVIDER`) and the README.

**What the email loses compared with Umami:** everything built on custom events: the North Star, the chatbot split, subsection scores and recommendations, player and stat rankings, TOTW and Players of the Month, league teams, links, and Web Vitals counts.

**Optional later step:** make the navigation store change the URL path (for example `/stats/player-stats`) with Next.js rewrites, so Cloudflare can count subsections. This isn't part of this plan.

**Your steps:**
1. Netlify → V3 site → **Site configuration → Environment variables** → add:
   - `NEXT_PUBLIC_ANALYTICS_PROVIDER = cloudflare`
   - `NEXT_PUBLIC_CF_BEACON_TOKEN = <V3 beacon token>`
   - `CF_ANALYTICS_TOKEN = <API token>`, marked secret
   - `CF_ACCOUNT_ID = <account id>`
   - `CF_SITE_TAG = <V3 site tag>`
   - optionally `CF_DASHBOARD_URL`
   - Leave every `UMAMI_*` variable as it is.
2. Merge the change to `develop` and check the deploy preview: the browser console shows no CSP errors, and the network tab shows a request to `cloudflareinsights.com`.
3. Merge to `main`. Within a few minutes, Cloudflare's Web Analytics for the V3 site shows visits.
4. After 7 days, Netlify → **Functions → cloudflare-weekly-report → Run now**. Check the email against the Cloudflare dashboard for the same week.

### 4.2 Portfolio V2 (`Portfolio-Projects/Portfolio-V2`, Astro on Netlify)

**Today:**
- an inline Umami script in `src/layouts/Layout.astro` and `LayoutSinglePage.astro`, production only;
- about 10 `data-umami-event` click events (Project click with slug, nav, contact, social, "See more", skills view toggle);
- `netlify/functions/umami-report.mjs`, a weekly Gmail report (`@weekly`).

**Code changes:**
1. **Provider check** from `PUBLIC_ANALYTICS_PROVIDER`. In both layouts, the Umami script renders when Umami is on, and the beacon renders when Cloudflare is on (`PUBLIC_CF_BEACON_TOKEN`, production only).
2. **Click events:** the `data-umami-event` attributes and `umami?.track` calls stay. They do nothing without the Umami script.
3. **Add `netlify/functions/cloudflare-report.mjs`** (`@weekly`, skips itself unless Cloudflare is on), using the same Gmail setup. It covers:
   - pageviews and visits against the week before;
   - top pages, where the `/projects/...` pages stand in for Project clicks;
   - top countries and referrers;
   - a day-by-day table.
4. **`umami-report.mjs`:** add the one-line provider check at the top.
5. **CSP**, if one is set (check `netlify.toml` and `astro.config`): add the Cloudflare addresses and keep Umami.
6. **Docs:** `.env.example`, CLAUDE.md, `.cursor/rules/astro-5.mdc`, and a switch-back note in `docs/UMAMI_TRACKING_REPORT.md`.

**What you lose:** click counts (projects, nav, contact, social, "See more").

**Your steps:**
1. Netlify → Portfolio site → Environment variables → add:
   - `PUBLIC_ANALYTICS_PROVIDER = cloudflare`
   - `PUBLIC_CF_BEACON_TOKEN`
   - `CF_ANALYTICS_TOKEN` (secret)
   - `CF_ACCOUNT_ID`
   - `CF_SITE_TAG`
   - Keep the `UMAMI_*` and Gmail variables.
2. Deploy, open the site, and check Cloudflare shows the visit.
3. After a week, **Functions → cloudflare-report → Run now** and check the email.

### 4.3 bangsluke Documentation (`bangsluke-documentation`, Docusaurus)

**Today:** `plugins/umami-analytics.js` injects the Umami script in production (`UMAMI_WEBSITE_ID`, `UMAMI_ENABLED`). Tracking only.

**Code changes:**
1. **Add `plugins/cloudflare-web-analytics.js`** (the same shape as the Umami plugin). It injects the beacon with `spa: true` from `CF_BEACON_TOKEN`, only in production and when Cloudflare is on.
2. **`docusaurus.config.js`:** register both plugins. Each reads `ANALYTICS_PROVIDER` and only injects its script when its provider is on.
3. **Docs:**
   - add "Cloudflare Web Analytics Setup" next to `docs/General Documentation/7UmamiAnalyticsSetup.md`, and add a switch-back note to the Umami page;
   - update the Development and Release checklist pages and `.env.example`;
   - check `src/theme/docsSidebarMeta.json` picks up the new page.

**Your steps:**
1. Netlify → docs site → Environment variables → add `ANALYTICS_PROVIDER = cloudflare` and `CF_BEACON_TOKEN`. Keep `UMAMI_*`.
2. Deploy, click through a few pages, and check Cloudflare shows a pageview for each page.

### 4.4 Bangeroo Music Website (`MVPs/Bangeroo-Music-Website`, Vite on Netlify)

**Today:**
- `src/js/analytics.js` loads `cloud.umami.is/script.js` from `VITE_UMAMI_WEBSITE_ID` and binds the `data-umami-event` clicks (contact email or phone, easter egg, EP Spotify click);
- a monthly Apps Script email (`scripts/google-apps-script.js`).

**Code changes:**
1. **`analytics.js`:** read `VITE_ANALYTICS_PROVIDER`. `loadUmamiScript` runs when Umami is on, and a new `loadCloudflareBeacon(VITE_CF_BEACON_TOKEN)` runs when Cloudflare is on. `trackEvent` is unchanged.
2. **`scripts/google-apps-script.js`:** add `sendMonthlyCloudflareReport()` alongside the Umami report. It uses the Apps Script `cfQuery` helper and covers pageviews and visits for the month against the month before, plus top countries, referrers and devices, and a day-by-day table. The existing Umami entry function checks the `ANALYTICS_PROVIDER` script property; the new one does too.
3. **CSP** in `netlify.toml`, if set: add the Cloudflare addresses.
4. **Docs:** `.env.example`, `SETUP.md` and the README.

**What you lose:** contact, easter-egg and Spotify click counts.

**Your steps:**
1. Netlify → Bangeroo site → Environment variables → add `VITE_ANALYTICS_PROVIDER = cloudflare` and `VITE_CF_BEACON_TOKEN`. Keep `VITE_UMAMI_WEBSITE_ID`.
2. In Bangeroo's Apps Script project:
   - paste the updated script;
   - add the script properties `ANALYTICS_PROVIDER = cloudflare`, `CF_ANALYTICS_TOKEN`, `CF_ACCOUNT_ID` and `CF_SITE_TAG`;
   - go to **Triggers** and point the monthly trigger at `sendMonthlyCloudflareReport`, or keep one entry function that checks the provider;
   - **Run** the function once by hand to test it.
3. Deploy the site, open it, and check Cloudflare.

### 4.5 New Tab V2 (`New-Tab-V2`, Netlify; it shows the stats rather than being tracked)

**Today:**
- `app.js` shows visitors, pageviews or visits trends next to each link that has a "Umami Tracking Link";
- `scripts/netlify-build.js` and `refresh-links.js` write `data/umami-config.json`, which includes the Umami API key;
- the browser calls `api.umami.is` directly.
- **Security issue:** anyone who can open the site can read the Umami key. Fix this as part of the move.

**Code changes:**
1. **Add `netlify/functions/site-stats.js`.** It takes `?provider=&ids=&period=` and returns the current and previous figures for each site.
   - For Cloudflare it uses `CF_ANALYTICS_TOKEN`, offering visits and pageviews.
   - For Umami it uses `UMAMI_API_KEY` on the server, giving the same visitors, pageviews and visits as today.
   - Both keys stay on the server.
2. **`refresh-links.js`:** read a new optional "Cloudflare Site Tag" column (next to "Umami Tracking Link") into `cfSiteTag` for each link, and keep `umamiId`.
3. **`app.js`:**
   - fetch from `/.netlify/functions/site-stats`, keeping the current cache, tooltips and trend display;
   - the provider comes from `data/analytics-config.json`, which the build writes from `ANALYTICS_PROVIDER` and which holds no secrets;
   - with Cloudflare, the metric toggle offers visits and pageviews only;
   - the Umami fetch code stays, and is used by the function when the provider is Umami.
4. **Build scripts:** stop writing the token into `data/umami-config.json` (it only keeps `enabled`).
5. **CSP** in `netlify.toml`: the function is on the same site, so `connect-src` no longer needs `https://api.umami.is`. Keep the entry anyway; it's harmless.
6. **Docs:** README, SETUP-GUIDE, CLAUDE.md and `.env.example`.

**Your steps:**
1. Add the "Cloudflare Site Tag" column to the links source and fill it in for the 4 sites.
2. Netlify → New Tab site → Environment variables → add `ANALYTICS_PROVIDER = cloudflare`, `CF_ANALYTICS_TOKEN` (secret) and `CF_ACCOUNT_ID`. Keep `UMAMI_API_KEY`; it now stays on the server.
3. Deploy, open New Tab, and check the figures appear next to the 4 links. Then check that `data/umami-config.json` on the live site no longer contains a key.
4. Rotate the Umami API key (create a new one in Umami and update Netlify), because the old one was public.

### 4.6 SoL: a Cloudflare analytics section in the daily, weekly, monthly and annual emails

**Today:**
- `scripts/Umami.gs` (with the `fetchUmamiStats` trigger) fills the **Umami** sheet for Portfolio, Dorkinians and Documentation;
- `buildSiteVisitorsTableForEmail_` (`Re-Usable Functions.gs`) builds the Site Visitors table in the **Coding** section of each email;
- since 2026-12-12 that section has been switched off with `<? if (false) { ?>`, and its `templ.SiteVisitorsTableHtml` lines commented out.

**Switch:** a script property `ANALYTICS_PROVIDER` (`cloudflare`, `umami`, `both`, `none`).
- **`umami` or `both`:** sets `templ.ShowSiteVisitors = true` and builds `SiteVisitorsTableHtml` exactly as before.
- **`cloudflare` or `both`:** sets `templ.ShowWebsiteAnalytics = true` and builds `WebsiteAnalyticsHtml`.
- In the templates, `<? if (false) { ?>` becomes `<? if (ShowSiteVisitors) { ?>`, and the new section sits behind `<? if (ShowWebsiteAnalytics) { ?>`.

**Data, without touching the Umami sheet.** The new code creates two tabs itself on first run (I won't open the SoL spreadsheet):
- **Cloudflare**: one block per site with Pageviews and Visits rows. Columns D to F are yesterday, the last 7 days and the last 30 days; G to I are the periods before them.
- **Cloudflare History**: one row per site per day: Date, Site, Pageviews, Visits, Sampled.
  - This keeps data beyond Cloudflare's 6 months, which the monthly and annual emails need.
  - The first run backfills about 180 days.

**New code (`scripts/CloudflareStats.gs`):**
- `CF_SITES_CONFIG_` lists the 4 sites, each with key, name, site tag, logo and dashboard link. It reuses the Site Visitors logos and adds Bangeroo.
- `fetchCloudflareStats()` runs from a daily trigger at 04:35, before the 05:05 email. It fills the Cloudflare tab, adds yesterday's rows to Cloudflare History, and does the first-run backfill.
- `buildWebsiteAnalyticsSectionForEmail_(type)`, where `type` is `Daily`, `Weekly`, `Monthly` or `Annual`, builds the HTML from the two tabs, plus a few live `cfTop` calls for the top-page lists.
  - The styling copies the Site Visitors table (`sol-data-table`, logos, change arrows).
  - Charts are made from Cloudflare History with the existing chart-image helpers, using the Slides route and then the oimg fallback, and `cid:` images, as was done for the Life Log charts. They must not go through the £-formatting helper.
- `EmailSummary.gs`: in each of the 4 email builders, set `ShowSiteVisitors` and `ShowWebsiteAnalytics` from the switch, and set `templ.WebsiteAnalyticsHtml` plus any images.
- `Umami.gs` and `buildSiteVisitorsTableForEmail_` are unchanged.

**What each email shows** (heading "Website Analytics", in the Coding section, under where Site Visitors sits):

| Email | Contents |
|---|---|
| **Daily** | A table, one row per site (logo, linked to its Cloudflare page): visits yesterday, last 7 days and last 30 days, each with its change on the period before (for example `42 (+5)`); total pageviews yesterday. No charts. |
| **Weekly** | A table for each site: visits and pageviews this week against last week, with change arrows; each site's top 3 pages; overall top 3 referrers and countries; a chart of daily visits per site over the last 7 days. |
| **Monthly** | A table for each site: visits and pageviews this month against last month, plus the same month last year once the history has 13 months; top 5 pages per site; top 5 referrers and countries; the device split (desktop, mobile, tablet); a chart of monthly visits per site over the last 6 months. |
| **Annual** | Visits and pageviews for the year for each site, with the best month and the busiest day; a chart of visits per site by month; top pages and referrers for the year (from Cloudflare's last 6 months, labelled as such). The first annual email only has data from when the move started, which it says. |

All figures say "visits", not "visitors", because Cloudflare has no unique visitors.

**Your steps:**
1. Paste `CloudflareStats.gs`, plus the updated `EmailSummary.gs`, `Re-Usable Functions.gs` and the four `EmailTemplate*.html` files, into the SoL Apps Script editor.
2. In **Project Settings → Script Properties**, add `ANALYTICS_PROVIDER = cloudflare`, `CF_ANALYTICS_TOKEN` and `CF_ACCOUNT_ID`. Add the 4 site tags to `CF_SITES_CONFIG_` in the code, or as `CF_SITE_TAGS` JSON if you'd rather keep them out of the code.
3. **Run** `fetchCloudflareStats` once by hand, and approve the permission prompt for external requests if it appears. Check that the Cloudflare and Cloudflare History tabs appear, with about 180 days of history.
4. Under **Triggers**, add `fetchCloudflareStats`, time-based, daily at 04:00 to 05:00 (the code aims for 04:35). Leave `fetchUmamiStats` deleted while the provider is `cloudflare`, and re-create it with `createUmamiStatsTrigger` if you switch back.
5. Run each email by hand once (the daily first, then the weekly, monthly and annual test functions or dates) and check the new section and charts.

---

## 5. Step-by-step migration (the order to do everything in)

**Step A: set up Cloudflare (you, about 20 minutes)**
1. Sign in to, or create, a free account at dash.cloudflare.com. No domain or DNS change is needed.
2. **Analytics & Logs → Web Analytics → Add a site.** Enter the hostname and choose the manual JavaScript snippet (not automatic setup). Do this for each of:
   - the Dorkinians V3 production domain
   - Portfolio V2
   - bangsluke Documentation
   - Bangeroo
3. For each site, open **Manage site** and copy the token from the snippet (`"token": "…"`). That's the public **beacon token**.
4. Copy your **Account ID** from the account home menu, **Copy account ID**.
5. **My Profile → API Tokens → Create Token → Create Custom Token.**
   - Name: "Web Analytics read". Permissions: **Account · Account Analytics · Read**. Account resources: your account only.
   - Leave out IP filtering, because Netlify's addresses change.
   - Create it and copy it once, straight into a password manager.
6. Find each site's **site tag**, which the API uses: open the site's Web Analytics page and look in the browser address bar. If it isn't there, give me the account ID and token as environment variables in a terminal (not in chat), and I'll list the site tags with one query.

**Step B: test the API (me, with your terminal)**
1. I run one `rumPageloadEventsAdaptiveGroups` query for the V3 site tag, through a small Node script that reads `CF_ANALYTICS_TOKEN` and `CF_ACCOUNT_ID` from your environment.
   - It confirms the fields, the date filters and the free plan's limits (it reads the `settings` node's `notOlderThan` and `maxDuration`).
   - The data will be empty until a script is live, but the shape check is what matters.
2. If anything differs from section 2, I adjust the plan before building.

**Step C: put the tracking script on every site (me, then you)**
1. I add the provider switch, the Cloudflare tracking script and the CSP changes in V3, Portfolio, Docs and Bangeroo. One branch per repo; you commit.
2. You add each site's environment variables (sections 4.1 to 4.4), deploy, and check the dashboard. A week or two of `both` is optional, for comparison.
3. Data starts building up. The reports need a full week of it.

**Step D: the reports (me, then you)** (V3 and Portfolio built 2026-12-20; Bangeroo monthly still to do)
1. I build `cfQuery` and the V3 weekly, Portfolio weekly and Bangeroo monthly Cloudflare reports, with the provider check added to the Umami reports.
2. After 7 days of data, you run each report by hand (Netlify **Run now**, Apps Script **Run**) and check it against the dashboard.

**Step E: SoL emails (me, then you)**
1. I write `CloudflareStats.gs` and the switches and sections in `EmailSummary.gs` and the templates.
2. You follow the steps in section 4.6.

**Step F: New Tab V2 (me, then you)**
1. I add the `site-stats` function and remove the key from the browser.
2. You add the site tag column and the environment variables, deploy, and rotate the Umami key.

**Step G: after 2 weeks**
- Downgrade Umami Cloud to Hobby; don't delete the account.
- Leave every `UMAMI_*` variable and script property where it is, so switching back stays a one-setting change.
- Update the README and `docs/` notes in each repo to say Cloudflare is live.

## 6. Switching back to Umami (any time)
1. Upgrade Umami to Pro (needed for the API) or move to a self-hosted Umami. Check the API keys still work, and rotate the one New Tab exposed.
2. Set `ANALYTICS_PROVIDER` (or its `NEXT_PUBLIC_`, `PUBLIC_` or `VITE_` version) to `umami`, or `both`:
   - in each site's Netlify settings, then redeploy;
   - in New Tab's Netlify settings;
   - in the Bangeroo and SoL script properties.
3. In SoL, run `createUmamiStatsTrigger` once (it re-creates the 04:30 `fetchUmamiStats` trigger).
4. Check:
   - the Umami dashboard shows visits again, and the custom events start arriving;
   - the next Umami reports arrive (V3 on Friday, Portfolio on Sunday, Bangeroo monthly);
   - SoL's Site Visitors section is back.
   - Each Cloudflare report skips itself while it's switched off.

## 7. Environment variables and script properties

| Where | Add (Cloudflare) | Keep (Umami) |
|---|---|---|
| V3 (Netlify) | `NEXT_PUBLIC_ANALYTICS_PROVIDER`, `NEXT_PUBLIC_CF_BEACON_TOKEN`, `CF_ANALYTICS_TOKEN`, `CF_ACCOUNT_ID`, `CF_SITE_TAG`, `CF_DASHBOARD_URL` (optional) | `NEXT_PUBLIC_UMAMI_SCRIPT_URL`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID`, `UMAMI_API_KEY`, `UMAMI_WEBSITE_ID`, `UMAMI_*` (optional ones) |
| Portfolio V2 (Netlify) | `PUBLIC_ANALYTICS_PROVIDER`, `PUBLIC_CF_BEACON_TOKEN`, `CF_ANALYTICS_TOKEN`, `CF_ACCOUNT_ID`, `CF_SITE_TAG` | `PUBLIC_UMAMI_WEBSITE_ID`, `UMAMI_WEBSITE_ID`, `UMAMI_URL`, `UMAMI_ENABLED`, `UMAMI_API_KEY` |
| Docs (Netlify) | `ANALYTICS_PROVIDER`, `CF_BEACON_TOKEN` | `UMAMI_WEBSITE_ID`, `UMAMI_URL`, `UMAMI_ENABLED` |
| Bangeroo (Netlify) | `VITE_ANALYTICS_PROVIDER`, `VITE_CF_BEACON_TOKEN` | `VITE_UMAMI_WEBSITE_ID` |
| Bangeroo (Apps Script) | `ANALYTICS_PROVIDER`, `CF_ANALYTICS_TOKEN`, `CF_ACCOUNT_ID`, `CF_SITE_TAG` | `UMAMI_API_URL`, `UMAMI_API_TOKEN`, `UMAMI_WEBSITE_ID` |
| New Tab V2 (Netlify) | `ANALYTICS_PROVIDER`, `CF_ANALYTICS_TOKEN`, `CF_ACCOUNT_ID` | `UMAMI_API_KEY` (server only, rotated) |
| SoL (Apps Script) | `ANALYTICS_PROVIDER`, `CF_ANALYTICS_TOKEN`, `CF_ACCOUNT_ID` (optional `CF_SITE_TAGS`) | `UMAMI_API_KEY`, `UMAMI_API_REGION` |

The beacon tokens are public (they're in the page). `CF_ANALYTICS_TOKEN` is secret: mark it secret in Netlify, and never paste it into chat, a repo or browser code.

## 8. Not changing
- Portfolio content (`src/content/skills/Umami.md` and the project pages), Job-Document-Creator-Tool `context/`, and the Obsidian notes describe Umami as a skill or tool you've used. Leave them, or add a Cloudflare line once the move is done.
- The SoL Life Log sheet and the Life Coach aren't involved.
