/** Calendar month names (January = 0). */
export const CALENDAR_MONTH_NAMES = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
] as const;

const MONTH_NAME_SET = new Set<string>(CALENDAR_MONTH_NAMES);
const MONTH_INDEX = new Map<string, number>(CALENDAR_MONTH_NAMES.map((name, index) => [name, index]));

export type PomMonthOccurrence = {
	monthName: string;
	/** Sort key: year * 12 + monthIndex (0=Jan). Lower = earlier. */
	sortKey: number;
};

/**
 * Extract a calendar month name from MatchDetail.seasonMonth values
 * such as "2026/27-October" or "2025/26-April".
 */
export function monthNameFromSeasonMonth(seasonMonth: string | null | undefined): string | null {
	if (!seasonMonth) return null;
	const trimmed = String(seasonMonth).trim();
	if (!trimmed) return null;

	const dashIndex = trimmed.lastIndexOf("-");
	if (dashIndex < 0 || dashIndex === trimmed.length - 1) return null;

	const monthPart = trimmed.slice(dashIndex + 1).trim();
	if (!monthPart) return null;

	const normalized =
		monthPart.charAt(0).toUpperCase() + monthPart.slice(1).toLowerCase();
	return MONTH_NAME_SET.has(normalized) ? normalized : null;
}

/**
 * Infer calendar year for a month name within a football season label (e.g. "2026/27").
 * Aug–Dec → start year; Jan–Jun → start year + 1; July → start year (preseason / early season).
 */
export function inferCalendarYearForSeasonMonth(
	season: string | null | undefined,
	monthName: string,
): number | null {
	if (!season) return null;
	const match = String(season).trim().match(/^(\d{4})[\/\-]/);
	if (!match) return null;
	const startYear = Number(match[1]);
	if (!Number.isFinite(startYear)) return null;

	const monthIndex = MONTH_INDEX.get(monthName);
	if (monthIndex == null) return null;

	// Jan (0) … Jun (5) fall in the second calendar year of the season.
	if (monthIndex <= 5) return startYear + 1;
	// Jul (6) … Dec (11): treat July as early-season (start year), same as Aug–Dec.
	return startYear;
}

export function sortKeyForYearMonth(year: number, monthIndex: number): number {
	return year * 12 + monthIndex;
}

/**
 * Parse an award/match date into a Date, or null if invalid.
 */
export function parseFlexibleDate(dateValue: unknown): Date | null {
	if (dateValue == null) return null;

	let dateStr = String(dateValue).trim();
	if (!dateStr) return null;

	if (typeof dateValue === "object" && dateValue !== null && "toString" in dateValue) {
		dateStr = String((dateValue as { toString: () => string }).toString()).trim();
	}

	let date: Date;
	if (dateStr.includes("T")) {
		date = new Date(dateStr);
	} else if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
		date = new Date(`${dateStr}T00:00:00`);
	} else {
		date = new Date(dateStr);
	}

	if (isNaN(date.getTime())) return null;
	return date;
}

/**
 * Extract a calendar month name from a PlayersOfTheMonth date value.
 */
export function monthNameFromAwardDate(dateValue: unknown): string | null {
	const date = parseFlexibleDate(dateValue);
	if (!date) return null;
	const monthIndex = date.getMonth();
	if (monthIndex < 0 || monthIndex > 11) return null;
	return CALENDAR_MONTH_NAMES[monthIndex];
}

function occurrenceFromDate(dateValue: unknown): PomMonthOccurrence | null {
	const date = parseFlexibleDate(dateValue);
	if (!date) return null;
	const monthIndex = date.getMonth();
	if (monthIndex < 0 || monthIndex > 11) return null;
	return {
		monthName: CALENDAR_MONTH_NAMES[monthIndex],
		sortKey: sortKeyForYearMonth(date.getFullYear(), monthIndex),
	};
}

function occurrenceFromSeasonMonth(
	seasonMonth: string | null | undefined,
	season?: string | null,
	earliestDate?: unknown,
): PomMonthOccurrence | null {
	// Prefer a real date when available (factors in calendar year correctly).
	if (earliestDate != null) {
		const fromDate = occurrenceFromDate(earliestDate);
		if (fromDate) return fromDate;
	}

	const monthName = monthNameFromSeasonMonth(seasonMonth);
	if (!monthName) return null;

	const monthIndex = MONTH_INDEX.get(monthName);
	if (monthIndex == null) return null;

	const seasonLabel =
		season ??
		(seasonMonth ? String(seasonMonth).slice(0, String(seasonMonth).lastIndexOf("-")) : null);
	const year = inferCalendarYearForSeasonMonth(seasonLabel, monthName);
	if (year == null) return null;

	return {
		monthName,
		sortKey: sortKeyForYearMonth(year, monthIndex),
	};
}

/**
 * Union month names from MatchDetail seasonMonth values (optionally with earliest dates)
 * and award dates, ordered chronologically by calendar year + month.
 */
export function buildOrderedPomMonths(input: {
	season?: string | null;
	seasonMonths?: Array<string | null | undefined>;
	/** Parallel to seasonMonths: earliest MatchDetail.date for that seasonMonth, when known. */
	seasonMonthEarliestDates?: unknown[];
	awardDates?: unknown[];
}): string[] {
	const byMonth = new Map<string, number>();

	const upsert = (occurrence: PomMonthOccurrence | null) => {
		if (!occurrence) return;
		const existing = byMonth.get(occurrence.monthName);
		if (existing == null || occurrence.sortKey < existing) {
			byMonth.set(occurrence.monthName, occurrence.sortKey);
		}
	};

	const seasonMonths = input.seasonMonths ?? [];
	const earliestDates = input.seasonMonthEarliestDates ?? [];
	for (let i = 0; i < seasonMonths.length; i++) {
		upsert(occurrenceFromSeasonMonth(seasonMonths[i], input.season, earliestDates[i]));
	}

	for (const awardDate of input.awardDates ?? []) {
		upsert(occurrenceFromDate(awardDate));
	}

	return Array.from(byMonth.entries())
		.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
		.map(([monthName]) => monthName);
}

/** Compare two month names using calendar sort keys when years are inferred from season. */
export function comparePomMonthsBySeason(
	a: string,
	b: string,
	season: string,
): number {
	const yearA = inferCalendarYearForSeasonMonth(season, a);
	const yearB = inferCalendarYearForSeasonMonth(season, b);
	const indexA = MONTH_INDEX.get(a) ?? 0;
	const indexB = MONTH_INDEX.get(b) ?? 0;
	if (yearA == null || yearB == null) return indexA - indexB;
	return sortKeyForYearMonth(yearA, indexA) - sortKeyForYearMonth(yearB, indexB);
}
