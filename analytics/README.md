# Anonymous quiz statistics

This directory contains an optional Cloudflare Worker + D1 backend for the GitHub Pages quiz. Once enabled, the quiz automatically sends one event after each completed run; there is no consent checkbox. The title screen displays a short notice describing the aggregate statistics. The Worker validates that the answer sequence is a real path in the quiz tree, then increments aggregate counters in one D1 batch. It does not store a per-run row, account, cookie, IP address, or user agent.

The endpoint is not active until you deploy the Worker and set the endpoint URL in all three site HTML files. A public endpoint can still receive forged requests, so treat totals as directional hobby-project statistics rather than audit-grade data. The Worker rejects invalid origins and paths, but Origin is not an authentication mechanism.

## 1. Create the D1 database

From the repository root, install Wrangler if needed and create the database:

```sh
npx wrangler d1 create whos-your-story-analytics
```

Copy the returned database ID into `analytics/wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.

Apply the schema:

```sh
npx wrangler d1 execute whos-your-story-analytics --remote --file=analytics/schema.sql
```

## 2. Set the admin token and deploy

Create a long random token and set it as a Cloudflare Worker secret. Do not commit it to GitHub:

```sh
npx wrangler secret put ADMIN_TOKEN --config analytics/wrangler.toml
npx wrangler deploy --config analytics/wrangler.toml
```

The deploy command returns a `workers.dev` URL. Use the base URL for the statistics dashboard and append `/collect` for the quiz endpoint.

## 3. Enable collection on the quiz

In `index.html`, `ko/index.html`, and `en/index.html`, replace the empty `analytics-endpoint` meta value with the Worker URL ending in `/collect`, for example:

```html
<meta name="analytics-endpoint" content="https://YOUR-WORKER.workers.dev/collect">
```

Commit and push the site update. The title screen will show a short notice. Completed runs are counted automatically while the endpoint is configured.

## 4. View aggregate statistics

Open `analytics/dashboard.html` on the GitHub Pages site. Enter the Worker base URL and admin token. The dashboard sends the token in an Authorization header, clears the input after submitting, and does not save it in local storage.

The database stores only:
- Per-question yes/no totals
- Result totals
- Answer-route totals grouped by language, character version, and result

Repeated completed attempts count as separate runs. A shared result link or an incomplete quiz is not counted. The site displays a notice, but does not ask visitors to opt in or out. The raw answer sequence is not stored per user; it appears only as a route key in the aggregate table.

## Additional coarse context statistics

For existing installations, run only the new `CREATE TABLE IF NOT EXISTS context_totals` statement from `schema.sql` in the D1 Console **before** deploying the updated worker. Existing tables and counts are preserved. Redeploy the full updated `worker.js` with the existing DB binding and ADMIN_TOKEN secret. The dashboard remains compatible with the earlier Worker.

For each completed quiz, the Worker increments separate country, first-level region, OS family, device category, and UTC calendar-day counters by language and phase. The five dimensions are not stored together as an individual event. Country and region are approximate IP-derived Cloudflare metadata; OS and device are best-effort header classifications, not reliable hardware identification. No raw IP, raw User-Agent, precise coordinates, cookies, or unique device IDs are written to D1. Counts start at the new deployment and cannot be reconstructed for earlier runs. The title screen describes the additional collection. Review applicable privacy disclosure/consent requirements and Cloudflare logging settings separately.

## Public result distribution

Deploy the updated `analytics/worker.js` to the existing Worker, retaining its DB binding and ADMIN_TOKEN secret. No migration or new table is needed. `GET /distribution` sums `result_totals` across all languages and character versions and returns only `{total, counts}` for eight phases. The private `/stats` endpoint remains token-protected. The client waits for the completion request before fetching statistics; repeat attempts count, shared result links do not. Percentages are based on completed runs, not unique people or population prevalence. Unavailable or empty statistics display a localized message instead of invented percentages.
