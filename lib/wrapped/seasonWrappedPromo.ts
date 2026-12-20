/** Inclusive calendar months (0-based, `Date#getMonth`) when the Player Profile promotes Season Wrapped. */
export const SEASON_WRAPPED_PROMO_MONTH_MIN = 3; // April
export const SEASON_WRAPPED_PROMO_MONTH_MAX = 7; // August

/** sessionStorage flag set once the "Wrapped Now Live" banner has shown in this tab (E2E tests set it to keep the banner away). */
export const WRAPPED_LIVE_BANNER_SESSION_KEY = "dorkinians:wrapped-live-banner-shown";

/** 0-based month: December. */
export const CALENDAR_WRAPPED_PROMO_MONTH = 11;

export function isSeasonWrappedPromoMonth(date: Date): boolean {
	const m = date.getMonth();
	return m >= SEASON_WRAPPED_PROMO_MONTH_MIN && m <= SEASON_WRAPPED_PROMO_MONTH_MAX;
}

export function isCalendarWrappedPromoMonth(date: Date): boolean {
	return date.getMonth() === CALENDAR_WRAPPED_PROMO_MONTH;
}

export type ActiveWrappedPromo =
	| { period: "season"; label: string; query: string }
	| { period: "calendar"; label: string; query: string };

/**
 * Which Wrapped is being promoted right now, if any.
 * Season promo (Apr–Aug of year Y) is the season that just finished: `(Y-1)/YY`.
 * Calendar promo (December) is the current calendar year.
 */
export function getActiveWrappedPromo(date: Date): ActiveWrappedPromo | null {
	const y = date.getFullYear();
	if (isCalendarWrappedPromoMonth(date)) {
		const year = String(y);
		return { period: "calendar", label: year, query: `year=${year}` };
	}
	if (isSeasonWrappedPromoMonth(date)) {
		const season = `${y - 1}/${String(y).slice(-2)}`;
		return { period: "season", label: season, query: `season=${encodeURIComponent(season)}` };
	}
	return null;
}
