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

/** Football season order: August through July. */
export const FOOTBALL_SEASON_MONTH_ORDER = [
	"August",
	"September",
	"October",
	"November",
	"December",
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
] as const;

const MONTH_NAME_SET = new Set<string>(CALENDAR_MONTH_NAMES);
const FOOTBALL_ORDER_INDEX = new Map(
	FOOTBALL_SEASON_MONTH_ORDER.map((name, index) => [name, index]),
);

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
 * Extract a calendar month name from a PlayersOfTheMonth date value.
 * Supports ISO dates, YYYY-MM-DD, and values like "Sat, 11 Aug 2026".
 */
export function monthNameFromAwardDate(dateValue: unknown): string | null {
	if (dateValue == null) return null;

	let dateStr = String(dateValue).trim();
	if (!dateStr) return null;

	// Neo4j Date / DateTime-like objects often stringify usefully; also handle toString.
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

	const monthIndex = date.getMonth();
	if (monthIndex < 0 || monthIndex > 11) return null;
	return CALENDAR_MONTH_NAMES[monthIndex];
}

/**
 * Union month names from MatchDetail seasonMonth values and award dates,
 * then return them in football season order (August → July).
 */
export function buildOrderedPomMonths(input: {
	seasonMonths?: Array<string | null | undefined>;
	awardDates?: unknown[];
}): string[] {
	const seen = new Set<string>();

	for (const seasonMonth of input.seasonMonths ?? []) {
		const name = monthNameFromSeasonMonth(seasonMonth);
		if (name) seen.add(name);
	}

	for (const awardDate of input.awardDates ?? []) {
		const name = monthNameFromAwardDate(awardDate);
		if (name) seen.add(name);
	}

	return FOOTBALL_SEASON_MONTH_ORDER.filter((name) => seen.has(name));
}

/** Compare two month names using football season order. Unknown months sort last. */
export function compareFootballSeasonMonths(a: string, b: string): number {
	const ai = FOOTBALL_ORDER_INDEX.get(a) ?? Number.MAX_SAFE_INTEGER;
	const bi = FOOTBALL_ORDER_INDEX.get(b) ?? Number.MAX_SAFE_INTEGER;
	return ai - bi;
}
