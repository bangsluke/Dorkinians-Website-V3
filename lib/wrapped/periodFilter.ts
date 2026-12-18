import type { WrappedPeriod } from "@/lib/wrapped/types";

export type { WrappedPeriod };

export function parseWrappedYear(raw: string | null | undefined): number | null {
	if (raw == null) return null;
	const t = String(raw).trim();
	if (!/^\d{4}$/.test(t)) return null;
	const y = Number.parseInt(t, 10);
	if (y < 1990 || y > 2100) return null;
	return y;
}

export function calendarYearBounds(year: number): { dateFrom: string; dateTo: string } {
	return { dateFrom: `${year}-01-01`, dateTo: `${year}-12-31` };
}

/** Query param that opts Wrapped into counting friendlies (`?friendlies=1`). Friendlies are excluded by default. */
export const WRAPPED_FRIENDLIES_PARAM = "friendlies";

export function parseWrappedIncludeFriendlies(raw: string | null | undefined): boolean {
	if (raw == null) return false;
	const t = String(raw).trim().toLowerCase();
	return t === "1" || t === "true" || t === "yes";
}

/** Query-string fragment (no leading `?`/`&`) for the friendlies opt-in, or empty when excluded. */
export function wrappedFriendliesQuery(includeFriendlies: boolean): string {
	return includeFriendlies ? `${WRAPPED_FRIENDLIES_PARAM}=1` : "";
}

/**
 * Cypher predicate for a Fixture alias in season or calendar Wrapped (parenthesised, safe to AND).
 * Calendar mode compares the `YYYY-MM-DD` prefix so string and temporal `date` values both work.
 * Friendlies (`compType` Friendly) are left out unless `includeFriendlies` is true.
 */
export function wrappedFixturePeriodWhere(alias: string, period: WrappedPeriod, includeFriendlies = false): string {
	const periodClause =
		period === "calendar" ?
			`substring(toString(${alias}.date), 0, 10) >= $dateFrom AND substring(toString(${alias}.date), 0, 10) <= $dateTo`
		:	`(${alias}.season = $seasonNorm OR ${alias}.season = $seasonHyphen)`;
	const friendlyClause = includeFriendlies ? "" : ` AND toLower(trim(coalesce(${alias}.compType, ''))) <> 'friendly'`;
	return `(${periodClause}${friendlyClause})`;
}

export function resolveWrappedPeriod(options: {
	year?: string | null | undefined;
	period?: string | null | undefined;
}): WrappedPeriod {
	if (parseWrappedYear(options.year) != null) return "calendar";
	if (options.period?.trim().toLowerCase() === "calendar") return "calendar";
	return "season";
}

export function sortYearsDesc(years: string[]): string[] {
	return [...years].sort((a, b) => Number(b) - Number(a) || b.localeCompare(a));
}

export function pickDefaultCalendarYear(yearsAvailable: string[], now: Date = new Date()): string | null {
	if (yearsAvailable.length === 0) return null;
	const current = String(now.getFullYear());
	return yearsAvailable.includes(current) ? current : yearsAvailable[0] ?? null;
}
