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

/**
 * Cypher predicate for a Fixture alias in season or calendar Wrapped (parenthesised, safe to AND).
 * Calendar mode compares the `YYYY-MM-DD` prefix so string and temporal `date` values both work.
 */
export function wrappedFixturePeriodWhere(alias: string, period: WrappedPeriod): string {
	if (period === "calendar") {
		return `(substring(toString(${alias}.date), 0, 10) >= $dateFrom AND substring(toString(${alias}.date), 0, 10) <= $dateTo)`;
	}
	return `(${alias}.season = $seasonNorm OR ${alias}.season = $seasonHyphen)`;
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
