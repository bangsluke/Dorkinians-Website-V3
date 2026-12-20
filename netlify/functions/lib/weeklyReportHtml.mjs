/**
 * Email building blocks for the Dorkinians weekly analytics reports (the green style of umami-weekly-report.mjs).
 * Used by cloudflare-weekly-report.mjs. The Umami report keeps its own copies so it stays unchanged.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;

export const TABLE_WRAP_STYLE = "width:100%;border:1px solid #bbf7d0;border-radius:8px;overflow:hidden;border-collapse:collapse;";

export function escapeHtml(s) {
	return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function stripeBg(i) {
	return i % 2 === 0 ? "#ecfdf5" : "#ffffff";
}

export function formatNumber(n) {
	return Math.round(Number(n) || 0).toLocaleString("en-GB");
}

export function trendArrows(curr, prev) {
	if (curr > prev) return '<span style="color:#15803d;font-size:14px;">&#9650;</span>';
	if (curr < prev) return '<span style="color:#b91c1c;font-size:14px;">&#9660;</span>';
	return '<span style="color:#9ca3af;">&#8212;</span>';
}

export function pctChange(curr, prev) {
	if (prev === 0) return curr > 0 ? "new" : "0%";
	const p = ((curr - prev) / prev) * 100;
	return `${p > 0 ? "+" : ""}${p.toFixed(1)}%`;
}

export function metricRow(label, curr, prev, i, opts = {}) {
	const border = opts.last ? "" : "border-bottom:1px solid #bbf7d0;";
	const fmt = opts.format || formatNumber;
	return `<tr style="background-color:${stripeBg(i)};">
		<td style="padding:9px 14px;font-family:system-ui,Arial,sans-serif;font-size:13px;color:#171717;${border}">${label}</td>
		<td style="padding:9px 14px;font-family:system-ui,Arial,sans-serif;font-size:13px;color:#171717;font-weight:700;${border}text-align:right;">${fmt(curr)}</td>
		<td style="padding:9px 14px;font-family:system-ui,Arial,sans-serif;font-size:13px;color:#6b7280;${border}text-align:right;">${fmt(prev)}</td>
		<td style="padding:9px 14px;font-family:system-ui,Arial,sans-serif;font-size:11px;color:#6b7280;${border}text-align:right;">${pctChange(curr, prev)}</td>
		<td style="padding:9px 14px;${border}text-align:center;">${trendArrows(curr, prev)}</td>
	</tr>`;
}

export function simpleRow(cells, i, last) {
	const border = last ? "" : "border-bottom:1px solid #bbf7d0;";
	return `<tr style="background-color:${stripeBg(i)};">
		${cells
			.map(
				(c, j) =>
					`<td style="padding:8px 12px;font-family:system-ui,Arial,sans-serif;font-size:12px;color:#171717;${border}${j > 0 ? "text-align:right;" : ""}">${c}</td>`,
			)
			.join("")}
	</tr>`;
}

export function headerRow(labels) {
	return `<tr style="background-color:#d1fae5;">${labels
		.map(
			(l, j) =>
				`<th style="text-align:${j === 0 ? "left" : "right"};padding:8px 12px;font-family:system-ui,Arial,sans-serif;font-size:11px;color:#065f46;">${l}</th>`,
		)
		.join("")}</tr>`;
}

export function sectionTitle(text) {
	return `<div style="font-family:system-ui,Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#047857;margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #bbf7d0;">${text}</div>`;
}

export function buildSecondaryTable(title, rowsHtml, explanationText = "") {
	const explainBlock = explanationText
		? `<p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:#6b7280;font-family:system-ui,Arial,sans-serif;">${escapeHtml(explanationText)}</p>`
		: "";
	return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
		<tr><td style="padding:12px 0 8px;">
			<div style="font-family:system-ui,Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#047857;border-bottom:2px solid #bbf7d0;padding-bottom:6px;">${title}</div>
			${explainBlock}
		</td></tr>
		<tr><td style="padding:0 0 16px;">
			<table width="100%" cellpadding="0" cellspacing="0" border="0" style="${TABLE_WRAP_STYLE}">
				<tbody>${rowsHtml}</tbody>
			</table>
		</td></tr>
	</table>`;
}

/** A horizontal bar for trend tables (email-safe nested table). */
export function barCell(value, max) {
	const widthPct = Math.max(4, Math.round(((Number(value) || 0) / Math.max(1, max)) * 100));
	return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;height:10px;background:#ecfdf5;border:1px solid #bbf7d0;border-radius:999px;table-layout:fixed;">
		<tr>
			<td width="${widthPct}%" style="width:${widthPct}%;background:#059669;border-radius:999px;font-size:0;line-height:0;">&nbsp;</td>
			<td style="font-size:0;line-height:0;">&nbsp;</td>
		</tr>
	</table>`;
}

export function formatPeriodDate(ts) {
	const d = new Date(ts);
	const weekday = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
	const day = String(d.getUTCDate()).padStart(2, "0");
	const month = d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
	return `${weekday} ${day} ${month} ${d.getUTCFullYear()}`;
}

export function formatShortDate(ts) {
	return new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
}

/**
 * Last completed UTC week: Sunday 00:00 inclusive start → next Sunday 00:00 exclusive end (7 days).
 * If the current week is still in progress, use the prior completed week. (Same as umami-weekly-report.mjs.)
 */
export function getCompletedUtcWeekWindows(nowMs) {
	const d = new Date(nowMs);
	d.setUTCHours(0, 0, 0, 0);
	const thisWeekSunday = d.getTime() - d.getUTCDay() * DAY_MS;
	let weekStart;
	let weekEnd;
	if (nowMs >= thisWeekSunday + WEEK_MS) {
		weekStart = thisWeekSunday;
		weekEnd = thisWeekSunday + WEEK_MS;
	} else {
		weekStart = thisWeekSunday - WEEK_MS;
		weekEnd = thisWeekSunday;
	}
	return { startAt: weekStart, endAt: weekEnd, prevStartAt: weekStart - WEEK_MS, prevEndAt: weekStart };
}

export function buildWeeklyRanges(endAt, weeks) {
	const start = endAt - weeks * WEEK_MS;
	return Array.from({ length: weeks }, (_, index) => {
		const weekStart = start + index * WEEK_MS;
		return { startAt: weekStart, endAt: weekStart + WEEK_MS };
	});
}
