/**
 * Cloudflare Web Analytics (RUM) GraphQL helper for the scheduled report functions.
 *
 * The same file lives in Dorkinians V3 and Portfolio V2 (netlify/functions/lib/cloudflareAnalytics.mjs). Keep them in
 * step, and in step with SoL's WebsiteViews.gs, which counts the same way:
 *   - only the site's own production host(s) (deploy previews, branch deploys and localhost are left out);
 *   - Cloudflare's bot filter (bot: 0).
 *
 * Env (server only):
 *   CF_ANALYTICS_TOKEN   API token with Account > Account Analytics > Read. Secret.
 *   CF_ACCOUNT_ID        Cloudflare account ID.
 *   CF_SITE_TAG          The site's Web Analytics site tag.
 *   CF_PRODUCTION_HOST   Comma-separated hosts to count (www is added). Falls back to the default passed in.
 *   CF_DASHBOARD_URL     Optional link to the site's Web Analytics page, for the email.
 *
 * Cloudflare returns GraphQL errors with HTTP 200, so cfQuery checks the errors array. The dataset isn't formally
 * documented; after about 7 days the data is sampled, so older figures are estimates.
 */

export const CF_GRAPHQL_URL = "https://api.cloudflare.com/client/v4/graphql";

const DAY_MS = 24 * 60 * 60 * 1000;

export function normaliseHost(value) {
	return String(value || "")
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, "")
		.replace(/[/?#:].*$/, "")
		.replace(/^www\./, "");
}

/** Hosts to count: each host with and without www. */
export function parseHosts(value, defaults = []) {
	let hosts = String(value || "")
		.split(",")
		.map(normaliseHost)
		.filter(Boolean);
	if (!hosts.length) hosts = defaults.map(normaliseHost).filter(Boolean);
	return hosts.flatMap((h) => [h, `www.${h}`]);
}

/** @returns {{token, accountId, siteTag, hosts: string[], dashboardUrl: string, missing: string[]}} */
export function cfConfigFromEnv(env = process.env, defaults = {}) {
	const cfg = {
		token: (env.CF_ANALYTICS_TOKEN || "").trim(),
		accountId: (env.CF_ACCOUNT_ID || "").trim(),
		siteTag: (env.CF_SITE_TAG || "").trim(),
		hosts: parseHosts(env.CF_PRODUCTION_HOST, defaults.hosts || []),
		dashboardUrl: (env.CF_DASHBOARD_URL || defaults.dashboardUrl || "https://dash.cloudflare.com/?to=/:account/web-analytics").trim(),
	};
	cfg.missing = [
		["CF_ANALYTICS_TOKEN", cfg.token],
		["CF_ACCOUNT_ID", cfg.accountId],
		["CF_SITE_TAG", cfg.siteTag],
	]
		.filter(([, v]) => !v)
		.map(([k]) => k);
	return cfg;
}

/** 'yyyy-mm-dd' for a UTC timestamp. */
export function ymd(ms) {
	return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(dateYmd, n) {
	return ymd(Date.parse(`${dateYmd}T00:00:00Z`) + n * DAY_MS);
}

/** The filter for a date range (inclusive 'yyyy-mm-dd' dates). Always the site, the bot filter and the hosts. */
export function cfFilter(cfg, from, to) {
	const and = [{ siteTag: cfg.siteTag }, { date_geq: from }, { date_leq: to }, { bot: 0 }];
	if (cfg.hosts && cfg.hosts.length) and.push({ requestHost_in: cfg.hosts });
	return { AND: and };
}

/** POSTs a query and returns viewer.accounts[0]. Throws on HTTP errors and on a non-empty errors array. */
export async function cfQuery(cfg, query, variables, fetchImpl = globalThis.fetch) {
	const res = await fetchImpl(CF_GRAPHQL_URL, {
		method: "POST",
		headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.token}` },
		body: JSON.stringify({ query, variables }),
	});
	const text = await res.text();
	if (!res.ok) throw new Error(`Cloudflare HTTP ${res.status}: ${text.slice(0, 300)}`);
	let json;
	try {
		json = JSON.parse(text);
	} catch {
		throw new Error(`Cloudflare returned non-JSON: ${text.slice(0, 200)}`);
	}
	if (Array.isArray(json.errors) && json.errors.length) {
		throw new Error(`Cloudflare: ${json.errors.map((e) => e.message).join("; ")}`);
	}
	const accounts = json?.data?.viewer?.accounts || [];
	if (!accounts.length) throw new Error("Cloudflare: no account found for CF_ACCOUNT_ID (check it, and that the token is for this account)");
	return accounts[0];
}

const GROUPS_QUERY = (fields, orderBy, limit) =>
	"query ($accountTag: string!, $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject) {" +
	"  viewer { accounts(filter: {accountTag: $accountTag}) {" +
	`    rumPageloadEventsAdaptiveGroups(limit: ${limit}, filter: $filter, orderBy: [${orderBy}]) { ${fields} }` +
	"  } } }";

async function groups(cfg, from, to, fields, orderBy, limit, fetchImpl) {
	const acc = await cfQuery(cfg, GROUPS_QUERY(fields, orderBy, limit), { accountTag: cfg.accountId, filter: cfFilter(cfg, from, to) }, fetchImpl);
	return acc.rumPageloadEventsAdaptiveGroups || [];
}

/**
 * One row per date from `from` to `to` inclusive (missing dates are zero).
 * @returns {Promise<Array<{date: string, pageviews: number, visits: number, sampleInterval: number}>>}
 */
export async function cfDaily(cfg, from, to, fetchImpl) {
	const rows = await groups(cfg, from, to, "count sum { visits } avg { sampleInterval } dimensions { date }", "date_ASC", 1000, fetchImpl);
	const byDate = new Map();
	for (const g of rows) {
		const d = g?.dimensions?.date;
		if (!d) continue;
		const prev = byDate.get(d) || { pageviews: 0, visits: 0, sampleInterval: 1 };
		byDate.set(d, {
			pageviews: prev.pageviews + (Number(g.count) || 0),
			visits: prev.visits + (Number(g?.sum?.visits) || 0),
			sampleInterval: Math.max(prev.sampleInterval, Number(g?.avg?.sampleInterval) || 1),
		});
	}
	const out = [];
	for (let d = from; d <= to; d = addDays(d, 1)) {
		out.push({ date: d, ...(byDate.get(d) || { pageviews: 0, visits: 0, sampleInterval: 1 }) });
	}
	return out;
}

/** Totals over a date range. sampled is true when any day was sampled (figures are estimates). */
export async function cfTotals(cfg, from, to, fetchImpl) {
	const days = await cfDaily(cfg, from, to, fetchImpl);
	return {
		pageviews: days.reduce((s, d) => s + d.pageviews, 0),
		visits: days.reduce((s, d) => s + d.visits, 0),
		sampled: days.some((d) => d.sampleInterval > 1),
		days,
	};
}

/**
 * Top values of one dimension (requestPath, refererHost, countryName, deviceType, userAgentBrowser, ...).
 * @returns {Promise<Array<{value: string, pageviews: number, visits: number}>>}
 */
export async function cfTop(cfg, from, to, dimension, n = 10, fetchImpl) {
	if (!/^[A-Za-z]+$/.test(dimension)) throw new Error(`Bad dimension: ${dimension}`);
	const rows = await groups(cfg, from, to, `count sum { visits } dimensions { ${dimension} }`, "count_DESC", n, fetchImpl);
	return rows.map((g) => ({
		value: g?.dimensions?.[dimension] ?? "",
		pageviews: Number(g.count) || 0,
		visits: Number(g?.sum?.visits) || 0,
	}));
}

/** cfTop, but never throws: a broken breakdown shouldn't stop the whole email. */
export async function cfTopSafe(cfg, from, to, dimension, n = 10, fetchImpl) {
	try {
		return await cfTop(cfg, from, to, dimension, n, fetchImpl);
	} catch (err) {
		console.warn(`cloudflareAnalytics: ${dimension} breakdown failed: ${err.message}`);
		return [];
	}
}

/** Analytics provider switch, the same rules as the sites: a missing or unknown value counts as "cloudflare". */
export function parseAnalyticsProvider(value) {
	const v = String(value || "").trim().toLowerCase();
	return ["cloudflare", "umami", "both", "none"].includes(v) ? v : "cloudflare";
}

export const providerIncludesCloudflare = (p) => p === "cloudflare" || p === "both";
export const providerIncludesUmami = (p) => p === "umami" || p === "both";
