// node --test --experimental-test-module-mocks __tests__/functions/  (npm run test:functions)
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

const sent = [];
mock.module("nodemailer", {
	exports: { default: { createTransport: () => ({ sendMail: async (msg) => sent.push(msg) }) } },
});

const cf = await import("../../netlify/functions/lib/cloudflareAnalytics.mjs");
const { default: report } = await import("../../netlify/functions/cloudflare-weekly-report.mjs");

const CFG = { token: "t", accountId: "acc", siteTag: "tag", hosts: cf.parseHosts("example.com") };

/** A fake fetch that records each GraphQL body and answers from `answer(body)`. */
function fakeFetch(answer) {
	const calls = [];
	const fn = async (url, init) => {
		const body = JSON.parse(init.body);
		calls.push(body);
		const out = answer(body);
		return { ok: true, status: 200, text: async () => JSON.stringify(out) };
	};
	fn.calls = calls;
	return fn;
}

const groupsOf = (groups) => ({ data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: groups }] } } });

describe("cloudflareAnalytics helper", () => {
	it("throws on a GraphQL errors array returned with HTTP 200", async () => {
		const f = fakeFetch(() => ({ data: null, errors: [{ message: "unknown field bot" }] }));
		await assert.rejects(cf.cfDaily(CFG, "2026-12-01", "2026-12-07", f), /unknown field bot/);
	});

	it("always sends the site, bot and host filters", async () => {
		const f = fakeFetch(() => groupsOf([]));
		await cf.cfDaily(CFG, "2026-12-01", "2026-12-07", f);
		await cf.cfTop(CFG, "2026-12-01", "2026-12-07", "requestPath", 5, f);
		for (const call of f.calls) {
			const and = call.variables.filter.AND;
			assert.deepEqual(and[0], { siteTag: "tag" });
			assert.ok(and.some((c) => c.bot === 0), "bot filter");
			assert.deepEqual(and.find((c) => c.requestHost_in).requestHost_in, ["example.com", "www.example.com"]);
		}
	});

	it("fills an empty week with zeros", async () => {
		const t = await cf.cfTotals(CFG, "2026-12-01", "2026-12-07", fakeFetch(() => groupsOf([])));
		assert.equal(t.days.length, 7);
		assert.equal(t.visits, 0);
		assert.equal(t.pageviews, 0);
		assert.equal(t.sampled, false);
	});

	it("sums days and flags sampled data", async () => {
		const f = fakeFetch(() =>
			groupsOf([
				{ count: 10, sum: { visits: 4 }, avg: { sampleInterval: 1 }, dimensions: { date: "2026-12-01" } },
				{ count: 6, sum: { visits: 2 }, avg: { sampleInterval: 10 }, dimensions: { date: "2026-12-03" } },
			]),
		);
		const t = await cf.cfTotals(CFG, "2026-12-01", "2026-12-03", f);
		assert.deepEqual([t.pageviews, t.visits, t.sampled], [16, 6, true]);
		assert.equal(t.days[1].pageviews, 0);
	});

	it("reads hosts and missing settings from env", () => {
		const c = cf.cfConfigFromEnv({ CF_ANALYTICS_TOKEN: "x" }, { hosts: ["https://www.Site.app/"] });
		assert.deepEqual(c.hosts, ["site.app", "www.site.app"]);
		assert.deepEqual(c.missing, ["CF_ACCOUNT_ID", "CF_SITE_TAG"]);
	});
});

describe("cloudflare-weekly-report", () => {
	const saved = { ...process.env };
	const realFetch = globalThis.fetch;
	beforeEach(() => {
		sent.length = 0;
		Object.assign(process.env, {
			CF_ANALYTICS_TOKEN: "t",
			CF_ACCOUNT_ID: "acc",
			CF_SITE_TAG: "tag",
			SMTP_SERVER: "smtp.test",
			SMTP_USERNAME: "u",
			SMTP_PASSWORD: "p",
			SMTP_FROM_EMAIL: "from@test",
			SMTP_TO_EMAIL: "to@test",
		});
		delete process.env.ANALYTICS_PROVIDER;
		delete process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER;
	});
	afterEach(() => {
		process.env = { ...saved };
		globalThis.fetch = realFetch;
	});

	it("skips itself when the provider is umami", async () => {
		process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER = "umami";
		const res = await report();
		assert.equal((await res.json()).skipped, true);
		assert.equal(sent.length, 0);
	});

	it("sends an email with traffic and breakdowns, counting the production host only", async () => {
		const f = fakeFetch((body) => {
			if (/dimensions \{ date \}/.test(body.query)) {
				const from = body.variables.filter.AND.find((c) => c.date_geq).date_geq;
				return groupsOf([{ count: 12, sum: { visits: 5 }, avg: { sampleInterval: 1 }, dimensions: { date: from } }]);
			}
			if (/requestPath/.test(body.query)) return groupsOf([{ count: 9, sum: { visits: 4 }, dimensions: { requestPath: "/" } }]);
			if (/refererHost/.test(body.query)) return groupsOf([{ count: 3, sum: { visits: 3 }, dimensions: { refererHost: "" } }]);
			return groupsOf([]);
		});
		globalThis.fetch = f;
		const res = await report();
		assert.equal(res.status, 200);
		assert.equal(sent.length, 1);
		const { subject, html } = sent[0];
		assert.match(subject, /^Dorkinians Website - Cloudflare Weekly Report \(/);
		assert.match(html, /Page views per visit/);
		assert.match(html, /Home \(stats, TOTW, club info\)/);
		assert.match(html, /\(direct \/ none\)/);
		assert.match(html, /dorkiniansfcstats\.co\.uk only/);
		// 2 totals + 10 breakdowns + 16 trend weeks.
		assert.equal(f.calls.length, 28);
		assert.ok(f.calls.every((c) => c.variables.filter.AND.some((x) => x.requestHost_in)));
	});

	it("fails clearly when the Cloudflare settings are missing", async () => {
		delete process.env.CF_SITE_TAG;
		const res = await report();
		assert.equal(res.status, 500);
		assert.equal(sent.length, 0);
	});
});
