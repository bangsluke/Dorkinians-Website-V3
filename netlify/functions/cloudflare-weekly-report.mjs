/**
 * Netlify scheduled function: weekly Cloudflare Web Analytics email for Dorkinians V3.
 * Schedule: Friday 00:00 UTC (`0 0 * * 5`), the same as the Umami report it replaces.
 * Skips itself unless the analytics provider (ANALYTICS_PROVIDER or NEXT_PUBLIC_ANALYTICS_PROVIDER) includes Cloudflare.
 *
 * Counts the production host only, with Cloudflare's bot filter (see lib/cloudflareAnalytics.mjs), so the E2E suite's
 * deploy-preview runs and other test hosts are left out.
 *
 * Env (Netlify):
 *   CF_ANALYTICS_TOKEN (secret), CF_ACCOUNT_ID, CF_SITE_TAG
 *   CF_PRODUCTION_HOST (optional, default dorkiniansfcstats.co.uk), CF_DASHBOARD_URL (optional)
 *   UMAMI_EMAIL_LOGO_URL (optional) - white/light logo for the header
 *   SMTP_SERVER, SMTP_PORT, SMTP_EMAIL_SECURE, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM_EMAIL, SMTP_TO_EMAIL
 */

import nodemailer from "nodemailer";
import {
	cfConfigFromEnv,
	cfTopSafe,
	cfTotals,
	parseAnalyticsProvider,
	providerIncludesCloudflare,
	ymd,
} from "./lib/cloudflareAnalytics.mjs";
import {
	DAY_MS,
	TABLE_WRAP_STYLE,
	barCell,
	buildSecondaryTable,
	buildWeeklyRanges,
	escapeHtml,
	formatNumber,
	formatPeriodDate,
	formatShortDate,
	getCompletedUtcWeekWindows,
	headerRow,
	metricRow,
	sectionTitle,
	simpleRow,
	stripeBg,
	trendArrows,
} from "./lib/weeklyReportHtml.mjs";

export const config = {
	schedule: "0 0 * * 5",
};

const DEFAULT_HOSTS = ["dorkiniansfcstats.co.uk"];
const TREND_WEEKS = 16;
const EMAIL_HEADER_LOGO_SRC = "https://bangsluke-assets.netlify.app/images/company-logos/Dorkinians.png";

const PAGE_LABELS = {
	"/": "Home (stats, TOTW, club info)",
	"/settings": "Settings",
	"/profile": "Profile",
	"/wrapped": "Wrapped",
	"/admin": "Admin",
};

/** Merge current and previous top lists into rows of [label, curr, prev, trend]. */
function comparisonRows(curr, prev, labelFn = (v) => v) {
	const prevMap = new Map(prev.map((r) => [r.value, r.visits]));
	return curr.map((r, idx) => {
		const p = prevMap.get(r.value) || 0;
		return simpleRow(
			[escapeHtml(labelFn(r.value)), formatNumber(r.visits), formatNumber(p), trendArrows(r.visits, p)],
			idx,
			idx === curr.length - 1,
		);
	});
}

function breakdownBlock(title, curr, prev, firstHeader, labelFn, note) {
	if (!curr.length) return "";
	return buildSecondaryTable(
		title,
		headerRow([firstHeader, "This week", "Prev", "Trend"]) + comparisonRows(curr, prev, labelFn).join(""),
		note,
	);
}

export default async () => {
	const provider = parseAnalyticsProvider(process.env.ANALYTICS_PROVIDER || process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER);
	if (!providerIncludesCloudflare(provider)) {
		console.log(`cloudflare-weekly-report: skipped (analytics provider is ${provider})`);
		return new Response(JSON.stringify({ skipped: true, provider }), { status: 200 });
	}

	const cf = cfConfigFromEnv(process.env, { hosts: DEFAULT_HOSTS });
	const host = process.env.SMTP_SERVER;
	const port = parseInt(process.env.SMTP_PORT || "587", 10);
	const secure = process.env.SMTP_EMAIL_SECURE === "true";
	const user = process.env.SMTP_USERNAME;
	const pass = process.env.SMTP_PASSWORD;
	const from = process.env.SMTP_FROM_EMAIL;
	const to = process.env.SMTP_TO_EMAIL;

	if (cf.missing.length) {
		console.error(`cloudflare-weekly-report: missing ${cf.missing.join(", ")}`);
		return new Response(JSON.stringify({ error: "Missing Cloudflare configuration" }), { status: 500 });
	}
	if (!host || !user || !pass || !from || !to) {
		console.error("cloudflare-weekly-report: missing SMTP env vars");
		return new Response(JSON.stringify({ error: "Missing SMTP configuration" }), { status: 500 });
	}

	// Sunday-to-Sunday UTC weeks; Cloudflare's date filter is inclusive, so the last day is the Saturday.
	const { startAt, endAt, prevStartAt, prevEndAt } = getCompletedUtcWeekWindows(Date.now());
	const s = ymd(startAt);
	const e = ymd(endAt - DAY_MS);
	const ps = ymd(prevStartAt);
	const pe = ymd(prevEndAt - DAY_MS);
	const trendRanges = buildWeeklyRanges(endAt, TREND_WEEKS);

	try {
		const top = (dim, n, a, b) => cfTopSafe(cf, a, b, dim, n);
		const [curr, prev, pagesC, pagesP, refC, refP, countryC, countryP, deviceC, deviceP, browserC, browserP, ...trend] =
			await Promise.all([
				cfTotals(cf, s, e),
				cfTotals(cf, ps, pe),
				top("requestPath", 10, s, e),
				top("requestPath", 50, ps, pe),
				top("refererHost", 6, s, e),
				top("refererHost", 50, ps, pe),
				top("countryName", 5, s, e),
				top("countryName", 50, ps, pe),
				top("deviceType", 5, s, e),
				top("deviceType", 10, ps, pe),
				top("userAgentBrowser", 5, s, e),
				top("userAgentBrowser", 50, ps, pe),
				...trendRanges.map((r) =>
					cfTotals(cf, ymd(r.startAt), ymd(r.endAt - DAY_MS)).catch((err) => {
						console.warn(`cloudflare-weekly-report: trend week ${ymd(r.startAt)} failed: ${err.message}`);
						return null;
					}),
				),
			]);

		const perVisit = (t) => (t.visits ? t.pageviews / t.visits : 0);
		let i = 0;
		const trafficRows =
			metricRow("Visits", curr.visits, prev.visits, i++) +
			metricRow("Page views", curr.pageviews, prev.pageviews, i++) +
			metricRow("Page views per visit", perVisit(curr), perVisit(prev), i++, {
				last: true,
				format: (n) => (Math.round(n * 10) / 10).toFixed(1),
			});

		const dayRows = curr.days
			.map((d, idx) =>
				simpleRow(
					[escapeHtml(formatPeriodDate(Date.parse(`${d.date}T00:00:00Z`))), formatNumber(d.visits), formatNumber(d.pageviews)],
					idx,
					idx === curr.days.length - 1,
				),
			)
			.join("");
		const dayBlock = buildSecondaryTable("Day by day", headerRow(["Day (UTC)", "Visits", "Page views"]) + dayRows);

		const pageLabel = (p) => (PAGE_LABELS[p] ? `${p} - ${PAGE_LABELS[p]}` : p || "(unknown)");
		const pagesBlock = breakdownBlock(
			"Top pages",
			pagesC,
			pagesP,
			"Path",
			pageLabel,
			"Visits that landed on each path. The stats, TOTW and club info sections share the home path, so Cloudflare can't split them.",
		);
		const refBlock = breakdownBlock(
			"Top referrers",
			refC,
			refP,
			"Referrer",
			(v) => v || "(direct / none)",
		);
		const countryBlock = breakdownBlock("Top countries", countryC, countryP, "Country", (v) => v || "(unknown)");
		const deviceBlock = breakdownBlock("Devices", deviceC, deviceP, "Device", (v) => v || "(unknown)");
		const browserBlock = breakdownBlock("Browsers", browserC, browserP, "Browser", (v) => v || "(unknown)");

		const trendWeeks = trendRanges.map((r, idx) => ({ ...r, visits: trend[idx] ? trend[idx].visits : null }));
		const trendMax = Math.max(1, ...trendWeeks.map((w) => w.visits || 0));
		const trendRows = trendWeeks
			.map((w, idx) => {
				const border = idx === trendWeeks.length - 1 ? "" : "border-bottom:1px solid #bbf7d0;";
				return `<tr style="background-color:${stripeBg(idx)};">
					<td style="padding:8px 12px;font-size:12px;color:#14532d;white-space:nowrap;${border}">${formatShortDate(w.startAt)} - ${formatShortDate(w.endAt - DAY_MS)}</td>
					<td style="padding:8px 12px;${border}">${barCell(w.visits || 0, trendMax)}</td>
					<td style="padding:8px 12px;font-size:12px;color:#14532d;font-weight:700;text-align:right;white-space:nowrap;${border}">${w.visits == null ? "-" : formatNumber(w.visits)}</td>
				</tr>`;
			})
			.join("");

		const periodStartLabel = formatPeriodDate(startAt);
		const periodEndLabel = formatPeriodDate(endAt);
		const subject = `Dorkinians Website - Cloudflare Weekly Report (${periodStartLabel} to ${periodEndLabel})`;
		const sampledNote =
			curr.sampled || prev.sampled
				? "Cloudflare sampled some of these days, so the figures are estimates. "
				: "";
		const customLogo = process.env.UMAMI_EMAIL_LOGO_URL?.trim();
		const logoSrc = customLogo || EMAIL_HEADER_LOGO_SRC;
		const logoStyle = customLogo
			? "display:block;width:52px;height:52px;"
			: "display:block;width:52px;height:52px;filter:brightness(0) invert(1);-webkit-filter:brightness(0) invert(1);";
		const navStyle = "font-family:system-ui,Arial,sans-serif;font-size:11px;font-weight:600;color:#ecfdf5;text-decoration:underline;";

		const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Dorkinians Cloudflare Weekly Report</title></head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:system-ui,Arial,sans-serif;color:#14532d;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;padding:16px 0;">
    <tr><td align="center" style="padding:0 6px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:980px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #bbf7d0;box-shadow:0 8px 24px rgba(6,78,59,0.12);">
        <tr><td style="padding:0;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:linear-gradient(135deg,#064e3b 0%,#047857 45%,#059669 100%);border-radius:12px 12px 0 0;">
            <tr><td style="padding:24px 28px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="vertical-align:middle;padding-right:16px;width:64px;"><img src="${escapeHtml(logoSrc)}" alt="Dorkinians" width="52" height="52" style="${logoStyle}" /></td>
                <td style="vertical-align:middle;">
                  <div style="font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#d9f99d;margin-bottom:4px;">Dorkinians Website</div>
                  <div style="font-size:20px;font-weight:700;color:#ffffff;line-height:1.2;">Cloudflare Weekly Report</div>
                </td>
              </tr></table>
            </td></tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#065f46;border-bottom:3px solid #facc15;">
            <tr><td style="padding:10px 12px;text-align:center;"><a href="${escapeHtml(cf.dashboardUrl)}" style="${navStyle}">Cloudflare Web Analytics</a></td></tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="padding:14px 28px 0;font-size:12px;color:#6b7280;">
              Period: <strong>${escapeHtml(periodStartLabel)}</strong> to <strong>${escapeHtml(periodEndLabel)}</strong> (completed UTC week, Sun 00:00&ndash;Sun 00:00). Prior week uses the same 7-day boundary.
              Counts ${escapeHtml(cf.hosts.filter((h) => !h.startsWith("www.")).join(", "))} only, with bots left out.
            </td>
          </tr></table>
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td style="padding:20px 28px 0;">${sectionTitle("Traffic")}</td></tr>
            <tr><td style="padding:0 28px 20px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="${TABLE_WRAP_STYLE}">
                <thead><tr>
                  <th style="background-color:#047857;color:#fff;padding:10px 14px;font-size:12px;font-weight:700;text-align:left;">Metric</th>
                  <th style="background-color:#047857;color:#fff;padding:10px 14px;font-size:12px;font-weight:700;text-align:right;">This week</th>
                  <th style="background-color:#047857;color:#fff;padding:10px 14px;font-size:12px;font-weight:700;text-align:right;">Prev week</th>
                  <th style="background-color:#047857;color:#fff;padding:10px 14px;font-size:12px;font-weight:700;text-align:right;">Change</th>
                  <th style="background-color:#047857;color:#fff;padding:10px 14px;font-size:12px;font-weight:700;text-align:center;width:48px;">Trend</th>
                </tr></thead>
                <tbody>${trafficRows}</tbody>
              </table>
              <p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:#6b7280;">A visit is counted when someone arrives from another site or a direct link. Cloudflare has no unique visitors (it uses no cookies).</p>
              ${dayBlock}
            </td></tr>
            <tr><td style="padding:0 28px 24px;">
              ${sectionTitle("16-week visits trend")}
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="${TABLE_WRAP_STYLE}">
                <tbody>${headerRow(["Week", "Trend", "Visits"])}${trendRows}</tbody>
              </table>
              <p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:#6b7280;">Approximate: Cloudflare samples data older than about 7 days and keeps about 6 months.</p>
            </td></tr>
            <tr><td style="padding:0 28px 28px;">
              ${sectionTitle("Detail &amp; breakdowns")}
              ${pagesBlock}${refBlock}${countryBlock}${deviceBlock}${browserBlock}
            </td></tr>
          </table>
        </td></tr>
      </table>
      <p style="max-width:980px;margin:16px auto 0;font-size:11px;color:#6b7280;text-align:center;line-height:1.5;">
        ${escapeHtml(sampledNote)}Cloudflare can't measure custom events, so the North Star, chatbot, subsection, player and team rankings from the Umami report aren't here.
        Netlify <code>cloudflare-weekly-report</code>.
      </p>
    </td></tr>
  </table>
</body>
</html>
`;

		const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
		await transporter.sendMail({ from, to, subject, html });
		console.log("cloudflare-weekly-report: email sent");
		return new Response(JSON.stringify({ ok: true, visits: curr.visits, pageviews: curr.pageviews }), { status: 200 });
	} catch (err) {
		console.error("cloudflare-weekly-report failed", err);
		return new Response(JSON.stringify({ error: "cloudflare-weekly-report failed; see the function log" }), { status: 500 });
	}
};

